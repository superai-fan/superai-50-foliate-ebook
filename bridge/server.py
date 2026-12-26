"""SuperAI 电子书工坊 — 轻量本地增强服务 (FastAPI + stdlib)."""

from __future__ import annotations

import base64
import io
import re
import uuid
import zipfile
from datetime import datetime, timezone
from html import escape as html_escape
from html.parser import HTMLParser
from typing import Any, Dict, List, Optional
from xml.etree import ElementTree as ET

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="SuperAI 电子书工坊本地服务",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

CHAPTER_HEADING_PATTERN = re.compile(
    r"^(?:"
    r"第\s*[零〇一二三四五六七八九十百千万两\d]+\s*[章节卷回部篇集](?:[\s：:·—\-.].*)?"
    r"|(?:Chapter|CHAPTER|Part|PART|Section)\s+\d+(?:[\s：:·—\-.].*)?"
    r"|(?:序言|序章|前言|引子|楔子|导读|导言|尾声|后记|番外|结语|附录|Prologue|Epilogue|Preface)(?:[\s：:·—\-.].*)?"
    r")$"
)


class _PlainTextExtractor(HTMLParser):
    """Lightweight stdlib HTML text extractor for sanitizing chapter inputs."""

    def __init__(self) -> None:
        super().__init__()
        self._parts: List[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: List[tuple[str, Optional[str]]]) -> None:
        lower = tag.lower()
        if lower in {"script", "style"}:
            self._skip_depth += 1
        elif lower in {"p", "br", "div", "h1", "h2", "h3", "h4", "li", "blockquote"}:
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        lower = tag.lower()
        if lower in {"script", "style"} and self._skip_depth > 0:
            self._skip_depth -= 1
        elif lower in {"p", "div", "h1", "h2", "h3", "h4", "li", "blockquote"}:
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0:
            self._parts.append(data)

    def get_text(self) -> str:
        return "".join(self._parts)


def strip_html_to_text(raw: str) -> str:
    if "<" not in raw and ">" not in raw:
        return raw
    parser = _PlainTextExtractor()
    parser.feed(raw)
    parser.close()
    return parser.get_text()


def clean_text_lines(raw_text: str) -> tuple[str, int]:
    normalized = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    lines = normalized.split("\n")
    result: List[str] = []
    cleaned_count = 0
    blank_streak = 0

    for line in lines:
        trimmed = line.strip(" \t\u3000")
        if trimmed != line:
            cleaned_count += 1
        if not trimmed:
            blank_streak += 1
            if blank_streak <= 1 and result:
                result.append("")
            else:
                cleaned_count += 1
            continue
        blank_streak = 0
        result.append(trimmed)

    while result and result[-1] == "":
        result.pop()

    return "\n".join(result), cleaned_count


def split_chapters_core(
    text: str,
    fallback_title: str = "正文",
    custom_pattern: Optional[str] = None,
) -> Dict[str, Any]:
    plain = strip_html_to_text(text)
    cleaned, cleaned_lines = clean_text_lines(plain)

    heading_re = CHAPTER_HEADING_PATTERN
    if custom_pattern and custom_pattern.strip():
        try:
            heading_re = re.compile(custom_pattern.strip())
        except re.error as exc:
            raise HTTPException(status_code=400, detail=f"无效的分章正则表达式: {exc}") from exc

    sections: List[Dict[str, Any]] = []
    current_title: Optional[str] = None
    current_lines: List[str] = []

    for line in cleaned.split("\n"):
        stripped = line.strip()
        if stripped and len(stripped) <= 64 and heading_re.match(stripped):
            if current_title is not None and (any(x.strip() for x in current_lines) or sections):
                sections.append({"title": current_title, "lines": current_lines})
            current_title = stripped
            current_lines = []
        else:
            if current_title is None:
                current_title = fallback_title
            current_lines.append(line)

    if current_title is not None:
        sections.append({"title": current_title, "lines": current_lines})

    chapters: List[Dict[str, Any]] = []
    total_chars = 0
    for sec in sections:
        body = "\n".join(sec["lines"]).strip()
        if not body and len(sections) > 1:
            continue
        char_count = len(re.sub(r"\s+", "", body))
        total_chars += char_count
        chapters.append(
            {
                "title": sec["title"],
                "content": body,
                "char_count": char_count,
            }
        )

    if not chapters:
        chapters.append({"title": fallback_title, "content": cleaned, "char_count": len(cleaned)})
        total_chars = len(cleaned)

    return {
        "chapter_count": len(chapters),
        "total_chars": total_chars,
        "cleaned_lines": cleaned_lines,
        "chapters": chapters,
    }


def _paragraphs_to_xhtml(content: str) -> str:
    cleaned, _ = clean_text_lines(strip_html_to_text(content))
    blocks = [p.strip() for p in re.split(r"\n+", cleaned) if p.strip()]
    if not blocks:
        return "<p></p>"
    return "\n    ".join(f"<p>{html_escape(p, quote=True)}</p>" for p in blocks)


def build_and_validate_epub3(req: "BuildEpubRequest") -> tuple[bytes, Dict[str, Any]]:
    if not req.chapters:
        raise HTTPException(status_code=400, detail="至少需要提供一个章节才能打包 EPUB")

    book_id = req.identifier or f"urn:uuid:{uuid.uuid4()}"
    modified_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    font_stack = (
        '"Songti SC", "Noto Serif SC", SimSun, serif'
        if req.font_family == "serif"
        else '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif'
    )

    css_content = (
        f"body {{ font-family: {font_stack}; font-size: {req.font_size}px; "
        f"line-height: {req.line_height}; color: #0F172A; background: #FFFFFF; "
        f"margin: 2em auto; max-width: 720px; padding: 0 1.2em; }}\n"
        f"h1 {{ font-size: 1.4em; font-weight: 600; text-indent: 0; }}\n"
        f"p {{ text-indent: {req.cjk_indent_em}em; margin: 0 0 0.85em 0; text-align: justify; }}\n"
    )

    container_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">\n'
        '  <rootfiles>\n'
        '    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />\n'
        '  </rootfiles>\n'
        '</container>\n'
    )

    manifest_lines = [
        '    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />',
        '    <item id="css" href="styles.css" media-type="text/css" />',
    ]
    spine_lines: List[str] = []
    nav_items: List[str] = []
    chapter_files: List[tuple[str, str]] = []
    total_chars = 0

    for idx, ch in enumerate(req.chapters, start=1):
        seq = f"{idx:03d}"
        fname = f"chapter-{seq}.xhtml"
        cid = f"ch-{seq}"
        safe_title = html_escape(ch.title.strip() or f"第 {idx} 章", quote=True)
        body_xhtml = _paragraphs_to_xhtml(ch.content)
        total_chars += len(re.sub(r"\s+", "", ch.content))

        xhtml = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<!DOCTYPE html>\n'
            f'<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="{html_escape(req.language, quote=True)}">\n'
            '<head>\n'
            '  <meta charset="utf-8" />\n'
            f'  <title>{safe_title}</title>\n'
            '  <link rel="stylesheet" type="text/css" href="styles.css" />\n'
            '</head>\n'
            '<body>\n'
            '  <section>\n'
            f'    <h1>{safe_title}</h1>\n'
            f'    {body_xhtml}\n'
            '  </section>\n'
            '</body>\n'
            '</html>\n'
        )
        chapter_files.append((f"OEBPS/{fname}", xhtml))
        manifest_lines.append(
            f'    <item id="{cid}" href="{fname}" media-type="application/xhtml+xml" />'
        )
        spine_lines.append(f'    <itemref idref="{cid}" />')
        nav_items.append(f'      <li><a href="{fname}">{safe_title}</a></li>')

    nav_xhtml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<!DOCTYPE html>\n'
        f'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="{html_escape(req.language, quote=True)}">\n'
        '<head>\n'
        '  <meta charset="utf-8" />\n'
        f'  <title>目录 - {html_escape(req.title, quote=True)}</title>\n'
        '  <link rel="stylesheet" type="text/css" href="styles.css" />\n'
        '</head>\n'
        '<body>\n'
        '  <nav epub:type="toc" id="toc">\n'
        '    <h1>目录</h1>\n'
        '    <ol>\n'
        + "\n".join(nav_items)
        + "\n    </ol>\n"
        '  </nav>\n'
        '</body>\n'
        '</html>\n'
    )

    content_opf = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">\n'
        '  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n'
        f'    <dc:identifier id="bookid">{html_escape(book_id, quote=True)}</dc:identifier>\n'
        f'    <dc:title>{html_escape(req.title, quote=True)}</dc:title>\n'
        f'    <dc:creator>{html_escape(req.author, quote=True)}</dc:creator>\n'
        f'    <dc:language>{html_escape(req.language, quote=True)}</dc:language>\n'
        f'    <dc:publisher>{html_escape(req.publisher, quote=True)}</dc:publisher>\n'
        f'    <dc:description>{html_escape(req.description, quote=True)}</dc:description>\n'
        f'    <meta property="dcterms:modified">{modified_iso}</meta>\n'
        '  </metadata>\n'
        '  <manifest>\n'
        + "\n".join(manifest_lines)
        + "\n  </manifest>\n"
        '  <spine>\n'
        + "\n".join(spine_lines)
        + "\n  </spine>\n"
        '</package>\n'
    )

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w") as zf:
        # EPUB3 mandates mimetype as first entry stored uncompressed
        zf.writestr("mimetype", b"application/epub+zip", compress_type=zipfile.ZIP_STORED)
        zf.writestr("META-INF/container.xml", container_xml.encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("OEBPS/styles.css", css_content.encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("OEBPS/content.opf", content_opf.encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("OEBPS/nav.xhtml", nav_xhtml.encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED)
        for path, xhtml in chapter_files:
            zf.writestr(path, xhtml.encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED)

    epub_bytes = buf.getvalue()

    # Validate generated EPUB3 ZIP and XML integrity
    with zipfile.ZipFile(io.BytesIO(epub_bytes), mode="r") as verify_zf:
        infos = verify_zf.infolist()
        first = infos[0]
        mimetype_ok = (
            first.filename == "mimetype"
            and first.compress_type == zipfile.ZIP_STORED
            and verify_zf.read("mimetype") == b"application/epub+zip"
        )
        ET.fromstring(verify_zf.read("META-INF/container.xml"))
        ET.fromstring(verify_zf.read("OEBPS/content.opf"))
        ET.fromstring(verify_zf.read("OEBPS/nav.xhtml"))
        for path, _ in chapter_files:
            ET.fromstring(verify_zf.read(path))
        entry_names = verify_zf.namelist()

    report = {
        "valid_epub3": mimetype_ok,
        "mimetype_first_uncompressed": mimetype_ok,
        "opf_valid_xml": True,
        "nav_valid_xml": True,
        "entry_count": len(entry_names),
        "entries": entry_names,
        "chapter_count": len(chapter_files),
        "total_chars": total_chars,
        "byte_size": len(epub_bytes),
        "metadata": {
            "identifier": book_id,
            "title": req.title,
            "author": req.author,
            "language": req.language,
            "publisher": req.publisher,
            "modified": modified_iso,
        },
    }
    return epub_bytes, report


# --- Pydantic Models ---


class PresetCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: str = ""
    settings: Dict[str, Any] = Field(default_factory=dict)


class SplitChaptersRequest(BaseModel):
    text: str = Field(..., min_length=1)
    fallback_title: str = "正文"
    custom_pattern: Optional[str] = None


class ChapterPayload(BaseModel):
    title: str = Field(..., min_length=1)
    content: str = ""


class BuildEpubRequest(BaseModel):
    title: str = Field(..., min_length=1)
    author: str = "佚名"
    language: str = "zh-CN"
    publisher: str = "SuperAI 电子书工坊"
    description: str = ""
    identifier: Optional[str] = None
    font_family: str = "serif"
    font_size: int = Field(default=18, ge=12, le=32)
    line_height: float = Field(default=1.8, ge=1.2, le=2.6)
    cjk_indent_em: int = Field(default=2, ge=0, le=4)
    chapters: List[ChapterPayload]
    return_binary: bool = False


class JobCreateRequest(BaseModel):
    book_title: str = Field(..., min_length=1)
    author: str = "佚名"
    source_text: str = Field(..., min_length=1)
    output_format: str = "epub"


class BatchCreateRequest(BaseModel):
    items: List[JobCreateRequest] = Field(..., min_length=1)


# --- In-Memory State ---

_PRESETS: Dict[str, Dict[str, Any]] = {
    "preset-classic-serif": {
        "id": "preset-classic-serif",
        "name": "经典纸书宋体",
        "description": "18px 宋体 · 1.8 行距 · 首行缩进 2 字符",
        "settings": {
            "fontSize": 18,
            "lineHeight": 1.8,
            "paragraphSpacing": 14,
            "contentWidth": 720,
            "fontFamily": "serif",
            "cjkIndentEm": 2,
            "layoutMode": "single",
            "paperTheme": "white",
        },
        "builtIn": True,
    },
    "preset-warm-double": {
        "id": "preset-warm-double",
        "name": "护眼米黄双栏",
        "description": "17px 宋体 · 护眼米黄纸底 · 双栏分页",
        "settings": {
            "fontSize": 17,
            "lineHeight": 1.75,
            "paragraphSpacing": 12,
            "contentWidth": 880,
            "fontFamily": "serif",
            "cjkIndentEm": 2,
            "layoutMode": "double",
            "paperTheme": "warm",
        },
        "builtIn": True,
    },
}

_JOBS: Dict[str, Dict[str, Any]] = {}


def _execute_ebook_job(req: JobCreateRequest) -> Dict[str, Any]:
    job_id = f"job-{uuid.uuid4().hex[:10]}"
    split_res = split_chapters_core(req.source_text, fallback_title=req.book_title)
    epub_req = BuildEpubRequest(
        title=req.book_title,
        author=req.author,
        chapters=[
            ChapterPayload(title=c["title"], content=c["content"])
            for c in split_res["chapters"]
        ],
    )
    _, report = build_and_validate_epub3(epub_req)
    record = {
        "id": job_id,
        "status": "completed",
        "book_title": req.book_title,
        "author": req.author,
        "output_format": req.output_format,
        "chapter_count": report["chapter_count"],
        "byte_size": report["byte_size"],
        "valid_epub3": report["valid_epub3"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    _JOBS[job_id] = record
    return record


# --- Routes ---


@app.get("/api/health")
def get_health() -> Dict[str, Any]:
    active_jobs = sum(1 for j in _JOBS.values() if j["status"] in {"queued", "running"})
    return {
        "status": "ok",
        "service": "superai-50-foliate-ebook-bridge",
        "version": "1.0.0",
        "preset_count": len(_PRESETS),
        "job_count": len(_JOBS),
        "active_jobs": active_jobs,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/presets")
def list_presets() -> Dict[str, Any]:
    return {"items": list(_PRESETS.values()), "total": len(_PRESETS)}


@app.post("/api/presets", status_code=201)
def create_preset(payload: PresetCreate) -> Dict[str, Any]:
    preset_id = f"preset-{uuid.uuid4().hex[:8]}"
    record = {
        "id": preset_id,
        "name": payload.name.strip(),
        "description": payload.description.strip(),
        "settings": payload.settings,
        "builtIn": False,
    }
    _PRESETS[preset_id] = record
    return record


@app.delete("/api/presets/{preset_id}")
def delete_preset(preset_id: str) -> Dict[str, Any]:
    if preset_id not in _PRESETS:
        raise HTTPException(status_code=404, detail="未找到指定排版方案")
    removed = _PRESETS.pop(preset_id)
    return {"deleted": True, "id": removed["id"]}


@app.post("/api/ebook/split-chapters")
def api_split_chapters(payload: SplitChaptersRequest) -> Dict[str, Any]:
    return split_chapters_core(
        text=payload.text,
        fallback_title=payload.fallback_title,
        custom_pattern=payload.custom_pattern,
    )


@app.post("/api/ebook/build-epub")
def api_build_epub(payload: BuildEpubRequest) -> Any:
    epub_bytes, report = build_and_validate_epub3(payload)
    if payload.return_binary:
        return Response(
            content=epub_bytes,
            media_type="application/epub+zip",
            headers={"Content-Disposition": 'attachment; filename="book.epub"'},
        )
    return {
        **report,
        "epub_base64": base64.b64encode(epub_bytes).decode("ascii"),
    }


@app.get("/api/jobs")
def list_jobs() -> Dict[str, Any]:
    return {"items": list(_JOBS.values()), "total": len(_JOBS)}


@app.post("/api/jobs", status_code=201)
def create_job(payload: JobCreateRequest) -> Dict[str, Any]:
    return _execute_ebook_job(payload)


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> Dict[str, Any]:
    if job_id not in _JOBS:
        raise HTTPException(status_code=404, detail="未找到指定任务")
    return _JOBS[job_id]


@app.post("/api/jobs/{job_id}/cancel")
def cancel_job(job_id: str) -> Dict[str, Any]:
    if job_id not in _JOBS:
        raise HTTPException(status_code=404, detail="未找到指定任务")
    job = _JOBS[job_id]
    job["status"] = "cancelled"
    return job


@app.post("/api/batch", status_code=201)
def create_batch(payload: BatchCreateRequest) -> Dict[str, Any]:
    batch_id = f"batch-{uuid.uuid4().hex[:8]}"
    created_jobs = [_execute_ebook_job(item) for item in payload.items]
    return {
        "batch_id": batch_id,
        "count": len(created_jobs),
        "jobs": created_jobs,
    }
