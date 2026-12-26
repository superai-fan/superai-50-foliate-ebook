"""Bridge API & EPUB3 structural integrity tests using FastAPI TestClient."""

from __future__ import annotations

import base64
import io
import zipfile
from xml.etree import ElementTree as ET

from fastapi.testclient import TestClient

from bridge.server import app

client = TestClient(app)


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["preset_count"] >= 2


def test_presets_crud() -> None:
    # List initial presets
    list_resp = client.get("/api/presets")
    assert list_resp.status_code == 200
    initial_total = list_resp.json()["total"]
    assert initial_total >= 2

    # Create preset
    create_resp = client.post(
        "/api/presets",
        json={
            "name": "测试大字宋体",
            "description": "22px 宋体护眼",
            "settings": {"fontSize": 22, "fontFamily": "serif"},
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    preset_id = created["id"]
    assert created["name"] == "测试大字宋体"

    # Delete preset
    del_resp = client.delete(f"/api/presets/{preset_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    # Delete missing returns 404
    missing_resp = client.delete(f"/api/presets/{preset_id}")
    assert missing_resp.status_code == 404


def test_split_chapters_chinese_english_and_cleaning() -> None:
    raw_manuscript = (
        "   序言：关于阅读   \r\n\r\n\r\n"
        "　　阅读是与作者对话的桥梁。   \n\n\n"
        "第一章 中文排版基础\n"
        "  汉字是方块字，讲究行距与留白。  \n\n"
        "Chapter 2 Digital Publishing\n"
        "   Clean EPUB3 packaging makes books portable.   \n"
    )
    resp = client.post("/api/ebook/split-chapters", json={"text": raw_manuscript})
    assert resp.status_code == 200
    data = resp.json()
    assert data["chapter_count"] == 3
    assert data["cleaned_lines"] > 0
    assert data["chapters"][0]["title"] == "序言：关于阅读"
    assert data["chapters"][1]["title"] == "第一章 中文排版基础"
    assert data["chapters"][2]["title"] == "Chapter 2 Digital Publishing"
    assert "阅读是与作者对话的桥梁。" in data["chapters"][0]["content"]
    assert not data["chapters"][0]["content"].startswith("　")


def test_build_epub3_structural_integrity() -> None:
    payload = {
        "title": "极简排版手册",
        "author": "SuperAI 编辑部",
        "language": "zh-CN",
        "publisher": "SuperAI 电子书工坊",
        "description": "用于验证标准 EPUB3 结构的真实测试样书。",
        "font_family": "serif",
        "font_size": 18,
        "line_height": 1.8,
        "cjk_indent_em": 2,
        "chapters": [
            {"title": "第一章 版面秩序", "content": "第一段正文。\n\n第二段正文包含特殊符号 <&> 。"},
            {"title": "第二章 导出规范", "content": "生成标准 EPUB3 文件并在阅读器中验证。"},
        ],
    }
    resp = client.post("/api/ebook/build-epub", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["valid_epub3"] is True
    assert data["mimetype_first_uncompressed"] is True
    assert data["opf_valid_xml"] is True
    assert data["nav_valid_xml"] is True
    assert data["chapter_count"] == 2
    assert data["byte_size"] > 500

    # Deep verify decoded ZIP stream & XML trees
    raw_bytes = base64.b64decode(data["epub_base64"])
    with zipfile.ZipFile(io.BytesIO(raw_bytes), mode="r") as zf:
        infos = zf.infolist()
        assert infos[0].filename == "mimetype"
        assert infos[0].compress_type == zipfile.ZIP_STORED
        assert zf.read("mimetype") == b"application/epub+zip"

        # Verify container.xml points to OEBPS/content.opf
        container_root = ET.fromstring(zf.read("META-INF/container.xml"))
        rootfiles = container_root.findall(
            ".//{urn:oasis:names:tc:opendocument:xmlns:container}rootfile"
        )
        assert len(rootfiles) == 1
        assert rootfiles[0].attrib["full-path"] == "OEBPS/content.opf"

        # Verify content.opf metadata, manifest, spine
        opf_root = ET.fromstring(zf.read("OEBPS/content.opf"))
        title_el = opf_root.find(".//{http://purl.org/dc/elements/1.1/}title")
        creator_el = opf_root.find(".//{http://purl.org/dc/elements/1.1/}creator")
        assert title_el is not None and title_el.text == "极简排版手册"
        assert creator_el is not None and creator_el.text == "SuperAI 编辑部"
        spine_refs = opf_root.findall(".//{http://www.idpf.org/2007/opf}itemref")
        assert len(spine_refs) == 2

        # Verify nav.xhtml TOC
        nav_root = ET.fromstring(zf.read("OEBPS/nav.xhtml"))
        links = nav_root.findall(".//{http://www.w3.org/1999/xhtml}a")
        assert [a.text for a in links] == ["第一章 版面秩序", "第二章 导出规范"]

        # Verify chapter XHTML escaping & well-formedness
        ch1_xml = ET.fromstring(zf.read("OEBPS/chapter-001.xhtml"))
        ch1_text = "".join(ch1_xml.itertext())
        assert "特殊符号 <&>" in ch1_text

    # Also test binary download mode
    bin_resp = client.post("/api/ebook/build-epub", json={**payload, "return_binary": True})
    assert bin_resp.status_code == 200
    assert bin_resp.headers["content-type"] == "application/epub+zip"
    assert bin_resp.content[:2] == b"PK"


def test_jobs_and_batch_endpoints() -> None:
    job_resp = client.post(
        "/api/jobs",
        json={
            "book_title": "单本任务测试",
            "author": "测试作者",
            "source_text": "第一章 测试\n\n这是任务正文内容。",
            "output_format": "epub",
        },
    )
    assert job_resp.status_code == 201
    job = job_resp.json()
    assert job["status"] == "completed"
    assert job["valid_epub3"] is True

    get_resp = client.get(f"/api/jobs/{job['id']}")
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == job["id"]

    cancel_resp = client.post(f"/api/jobs/{job['id']}/cancel")
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"

    batch_resp = client.post(
        "/api/batch",
        json={
            "items": [
                {
                    "book_title": "批量书籍一",
                    "author": "作者甲",
                    "source_text": "第一章 甲\n\n内容甲。",
                },
                {
                    "book_title": "批量书籍二",
                    "author": "作者乙",
                    "source_text": "第一章 乙\n\n内容乙。",
                },
            ]
        },
    )
    assert batch_resp.status_code == 201
    batch = batch_resp.json()
    assert batch["count"] == 2
    assert len(batch["jobs"]) == 2
