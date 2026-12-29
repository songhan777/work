"""只处理受支持的正文。复杂文件在独立、有时限的只读解析进程中打开。"""

from __future__ import annotations

import io
import os
import re
import subprocess
import sys
import unicodedata
from pathlib import Path
from zipfile import ZipFile

MAX_BYTES = 5 * 1024 * 1024
MAX_TEXT = 200_000
OFFICE_NS = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


class ExtractionError(ValueError):
    """对调用方公开的固定错误，不包含上传原文或文件路径。"""


def clean(text: str) -> str:
    text = unicodedata.normalize("NFC", text.replace("\r\n", "\n").replace("\r", "\n"))
    if re.search(r"[\x00-\x08\x0b\x0e-\x1f\x7f]", text):
        raise ExtractionError("正文包含不能索引的控制字符")
    text = re.sub(r"[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]", "", text)
    text = re.sub(r"[ \t]+", " ", text).strip()
    if not text or len(text) > MAX_TEXT:
        raise ExtractionError("正文需含 1 到 200000 字符，扫描件请先做 OCR")
    return text


def _docx(data: bytes) -> str:
    from defusedxml import ElementTree

    with ZipFile(io.BytesIO(data)) as archive:
        files = archive.infolist()
        names = {f.filename for f in files}
        if (
            len(files) > 1000
            or len(names) != len(files)
            or sum(f.file_size for f in files) > 32 * 1024 * 1024
            or not {"[Content_Types].xml", "word/document.xml"} <= names
        ):
            raise ExtractionError("无效 DOCX")
        for f in files:
            if (
                f.flag_bits & 1
                or f.filename.startswith("/")
                or "\\" in f.filename
                or ".." in f.filename.split("/")
                or f.filename.lower().endswith("vbaproject.bin")
                or f.file_size > 250 * max(f.compress_size, 1)
            ):
                raise ExtractionError("DOCX 包含不支持的压缩内容")
        # 不展开文件夹，不解析嵌入对象、关系、超链接或外部资源。
        with archive.open("word/document.xml") as source:
            xml = source.read(MAX_BYTES + 1)
        if len(xml) > MAX_BYTES:
            raise ExtractionError("DOCX 正文结构过大")
        tree = ElementTree.fromstring(xml, forbid_dtd=True)
    if tree.tag != OFFICE_NS + "document":
        raise ExtractionError("DOCX 正文格式不受支持")
    parts = []
    for paragraph in tree.iter(OFFICE_NS + "p"):
        parts.append("".join(n.text or "" for n in paragraph.iter(OFFICE_NS + "t")))
    return "\n".join(parts)


def _pdf(data: bytes) -> str:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data), strict=True)
    if reader.is_encrypted or len(reader.pages) > 100:
        raise ExtractionError("PDF 已加密或超过页数限制")
    pieces, length = [], 0
    for page in reader.pages:
        text = page.extract_text() or ""
        length += len(text)
        if length > MAX_TEXT:
            raise ExtractionError("PDF 文本多于 20 万字符")
        pieces.append(text)
    return "\n".join(pieces)


def _child(kind: str) -> None:
    # Linux 容器内再加单进程限制。Windows 依赖父进程超时和部署方的资源限制。
    if sys.platform == "linux":
        import resource

        resource.setrlimit(resource.RLIMIT_CPU, (12, 12))
        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024**2,) * 2)
    data = sys.stdin.buffer.read(MAX_BYTES + 1)
    value = _pdf(data) if kind == ".pdf" else _docx(data)
    sys.stdout.buffer.write(clean(value).encode("utf-8"))


def extract(filename: str, raw: bytes) -> str:
    if not (0 < len(raw) <= MAX_BYTES):
        raise ExtractionError("文件为空或超过 5 MiB")
    if not filename or len(filename) > 255 or re.search(r"[/\\:\x00-\x1f]", filename):
        raise ExtractionError("请使用不含路径的文件名")
    kind = Path(filename).suffix.casefold()
    if kind in {".md", ".txt"}:
        try:
            return clean(raw.decode("utf-8-sig"))
        except UnicodeDecodeError:
            raise ExtractionError("请将文本另存为 UTF-8") from None
    magic = {".pdf": b"%PDF-", ".docx": b"PK\x03\x04"}.get(kind)
    if not magic or not raw.startswith(magic):
        raise ExtractionError("仅支持格式与扩展名一致的 PDF、DOCX、TXT、MD")
    # 使用当前虚拟环境中安装的解析模块，剔除模型密钥和数据源配置。
    env = {
        k: v
        for k, v in os.environ.items()
        if k.upper() in {"SYSTEMROOT", "TEMP", "TMP", "TMPDIR", "LANG", "LC_ALL"}
    }
    try:
        proc = subprocess.run(
            [sys.executable, "-I", "-B", str(Path(__file__).resolve()), kind],
            input=raw,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env=env,
            check=True,
            timeout=18,
        )
    except subprocess.TimeoutExpired:
        raise ExtractionError("解析超时，请按章节拆分文件") from None
    except (subprocess.CalledProcessError, OSError):
        raise ExtractionError("解析失败，请检查文件格式、加密、页数、正文和资源上限") from None
    return clean(proc.stdout.decode("utf-8"))


if __name__ == "__main__":
    _child(sys.argv[1])
