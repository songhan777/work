"""Offline checks against the HTML with Python 3.12. Use an isolated environment.

Dependencies tested: PyYAML 6.0.3, jsonschema 4.25.1, Jinja2 3.1.6, elasticsearch 8.19.2
Run: python guide-src/check-cloud-schema.py SCHEMA_DIR
Supply these official files in SCHEMA_DIR (no automatic downloads):
  https://raw.githubusercontent.com/kubernetes/kubernetes/v1.28.15/api/openapi-spec/v3/
    api__v1_openapi.json, apis__networking.k8s.io__v1_openapi.json,
    apis__rbac.authorization.k8s.io__v1_openapi.json
  https://gitlab.com/gitlab-org/gitlab/-/raw/v17.11.0-ee/app/assets/javascripts/editor/schema/ci.json
  https://raw.githubusercontent.com/SigmaHQ/sigma-specification/refs/heads/main/json-schema/sigma-detection-rule-schema.json

For #14 follow the guide using a disposable working directory, trusted local
provider mirror and reviewed lockfile. Also run terraform fmt -check -diff main.tf.
Tested with Terraform 1.14.7 and hashicorp/aws 6.30.0 on windows_amd64.
"""
import argparse
import html
import json
import re
from pathlib import Path

import jinja2
import jsonschema
import yaml
from elasticsearch.dsl import Search
from referencing import Registry

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("schemas", type=Path)
schemas = parser.parse_args().schemas
page = Path(__file__).resolve().parents[1] / "network-security-expert-guide.html"
document = page.read_text(encoding="utf-8")
if not __debug__:
    raise RuntimeError("Do not disable assertions with -O")


def code(n):
    card = document.split(f'id="code-{n}"', 1)[1].split("</details>", 1)[0]
    block = card.split("<code>", 1)[1].split("</code>", 1)[0]
    return html.unescape(re.sub(r"</?span\b[^>]*>", "", block))


def schema(name):
    return json.loads((schemas / name).read_text(encoding="utf-8"))


# Only local references. Use v3 to preserve Kubernetes IntOrString's oneOf.
for number in (8, 9):
    for obj in yaml.safe_load_all(code(number)):
        api = obj["apiVersion"]
        group, _, version = api.rpartition("/")
        filename = "apis__" + group + "__" + version if group else "api__" + version
        components = schema(filename + "_openapi.json")["components"]
        target = {"group": group, "version": version, "kind": obj["kind"]}
        [name] = [k for k, v in components["schemas"].items()
                  if target in v.get("x-kubernetes-group-version-kind", [])]
        spec = {"components": components, "$ref": "#/components/schemas/" + name}
        validator = jsonschema.Draft4Validator(spec, registry=Registry())
        validator.validate(obj)
        assert not validator.is_valid({**obj, "metadata": "invalid"})
        print(number, name, "OpenAPI v3 PASS")

for number, filename, field in [(10, "ci.json", "stages"),
                                (13, "sigma-detection-rule-schema.json", "level")]:
    spec = schema(filename)
    cls = jsonschema.validators.validator_for(spec)
    validator = cls(spec, registry=Registry())
    obj = yaml.safe_load(code(number))
    validator.validate(obj)
    assert not validator.is_valid({**obj, field: 42})
    print(number, filename, "JSON Schema PASS")

body = json.loads(code(12).split("\n", 2)[2])
assert Search.from_dict(body).to_dict() == body
print("12 Elasticsearch DSL round trip PASS")

[play] = yaml.safe_load(code(15))
expressions = play["tasks"][2]["ansible.builtin.assert"]["that"]
env = jinja2.Environment(undefined=jinja2.StrictUndefined)
checks = [env.compile_expression(expr) for expr in expressions]
directory = dict(exists=True, isdir=True, islnk=False, uid=1000)
samples = [
    ("1000", {"exists": False}, True),
    ("0", {"exists": False}, False),
    ("1000", directory, True),
    ("1000", dict(directory, uid=999), False),
    ("1000", dict(directory, isdir=False), False),
    ("1000", dict(directory, isdir=False, islnk=True), False),
    ("1000", dict(directory, islnk=True), False),
    ("", {"exists": False}, False),
]
for uid, stat, expected in samples:
    result = all(check(actor={"stdout": uid}, before={"stat": stat}) for check in checks)
    assert result is expected, (uid, stat, result)
print("15 Jinja2 guard expressions PASS", len(samples), "cases")
print("Offline checks only. No deployment, search execution or permission changes.")
