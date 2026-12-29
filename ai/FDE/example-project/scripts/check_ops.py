"""Offline configuration tests. Needs the Docker Compose CLI, not a running engine."""
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

import manage


def run(command):
    file = manage.ROOT / "compose.yaml"
    base = [*command, "-f", str(file)]
    with TemporaryDirectory() as temp:
        for mode, (suffix, port) in manage.PROJECTS.items():
            envfile = Path(temp) / mode
            with patch.object(manage, "ENV", envfile):
                manage.init(mode)
                original = envfile.read_text("utf-8")
                try:
                    manage.init(mode)
                except FileExistsError:
                    assert envfile.read_text("utf-8") == original
                else:
                    raise AssertionError("已覆盖环境文件")
            # Isolate from process variables that Compose would prioritize over the sample.
            clean = {key: os.environ[key] for key in ("PATH", "HOME", "SYSTEMROOT", "USERPROFILE", "TEMP", "TMP")
                     if key in os.environ}
            if mode == "production":
                clean.update(MODEL_BASE_URL="https://example.invalid/v1", MODEL_API_KEY="test-unused",
                             CHAT_MODEL="fixture", EMBED_MODEL="fixture")
            with patch.dict(os.environ, clean, clear=True):
                cmd = [*base, "--env-file", str(envfile)]
                for profile, n in (([], 6), (["--profile", "ollama"], 7),
                                   (["--profile", "monitoring"], 8), (["--profile", "*"], 9)):
                    with patch.object(manage, "COMPOSE", cmd + profile):
                        services = manage.settings()
                        manage.check_config(services)
                        assert len(services) == n
                        assert manage.base_url(services) == f"http://127.0.0.1:{port}"
                        assert all(p["host_ip"] == "127.0.0.1"
                                   for s in services.values() for p in s.get("ports", []))
                        assert not any("ports" in services[name] for name in ("db", "redis", "api", "worker"))
                        for key in ("api", "worker"):
                            env = services[key]["environment"]
                            assert env["PGUSER"] == "beichen_app" and env["APP_ENV"] == mode
                            assert not {"POSTGRES_PASSWORD", "ADMIN_PASSWORD"}.intersection(env)
                            assert services[key]["depends_on"]["migrate"]["condition"] == "service_completed_successfully"
                            assert services[key]["read_only"] is True
                        assert "JWT_SECRET" not in services["worker"]["environment"]
                        assert "WEBHOOK_TOKEN" not in services["api"]["environment"]
                        assert all(services[n]["environment"]["VECTOR_INDEX"] == "exact" for n in ("api", "migrate", "worker"))
                        assert all(services[n]["environment"]["EMBED_DIM"] == "768" for n in ("api", "migrate", "worker"))
                image = "registry.example.invalid/beichen-api@sha256:" + "f" * 64
                os.environ["BEICHEN_IMAGE"] = image
                with patch.object(manage, "COMPOSE", cmd + ["-f", "compose.release.yaml"]):
                    s = manage.settings()
                    manage.check_release(s)
                    assert all(s[k]["image"] == image for k in ("api", "worker", "migrate"))
                    s["worker"]["image"] = "beichen:test"
                    try:
                        manage.check_release(s)
                    except ValueError:
                        pass
                    else:
                        raise AssertionError("拒绝混合发布版本的检查未生效")
        bad = Path(temp) / "sample.dump"
        bad.write_bytes(b"intentional test data")
        Path(f"{bad}.sha256").write_text("0" * 64, encoding="ascii")
        for target in ("postgres", "bad-name", "recovery_test"):
            try:
                manage.restore(bad, target)
            except ValueError:
                pass
            else:
                raise AssertionError("无效参数或摘要未阻止恢复")
    data = json.loads((manage.ROOT / "monitoring/dashboard.json").read_text("utf-8"))
    assert len(data["panels"]) == 8
    print("OK: 3 modes x (4 profiles + release), secret scope, init, restore guards, Grafana panels")


if __name__ == "__main__":
    if not __debug__:
        sys.exit("请勿用 -O 跳过断言")
    run([str(Path(sys.argv[1]).resolve())] if len(sys.argv) > 1 else ["docker", "compose"])
