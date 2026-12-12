import os
import re
import shutil
import subprocess
import zipfile
from pathlib import Path

EPUB_PATH = Path("资料/原书/Co-Intelligence Living and Working with AI (Ethan Mollick) (z-library.sk, 1lib.sk, z-lib.sk).epub")
BOOK_NAME = "Co-Intelligence Living and Working with AI (Ethan Mollick)"
PROJECT_PATH = "学习/读书-《共智 co-intelligence》"
BOOK_DIR = Path("资料") / BOOK_NAME
IMG_DIR = BOOK_DIR / "img"
TMP_HTML_DIR = Path("资料/.tools/html")

CHAPTERS = [
    ("OEBPS/xhtml/06_Introduction_Three_Sl.xhtml", "00-Introduction Three Sleepless Nights", "Introduction: Three Sleepless Nights", "前言"),
    ("OEBPS/xhtml/08_1_Creating_Alien_Mind.xhtml", "01-Creating Alien Minds", "1: Creating Alien Minds", "Part I"),
    ("OEBPS/xhtml/09_2_Aligning_the_Alien.xhtml", "02-Aligning the Alien", "2: Aligning the Alien", "Part I"),
    ("OEBPS/xhtml/10_3_Four_Rules_for_Co-I.xhtml", "03-Four Rules for Co-Intelligence", "3: Four Rules for Co-Intelligence", "Part I"),
    ("OEBPS/xhtml/12_4_Ai_as_a_Person.xhtml", "04-AI as a Person", "4: AI as a Person", "Part II"),
    ("OEBPS/xhtml/13_5_Ai_as_a_Creative.xhtml", "05-AI as a Creative", "5: AI as a Creative", "Part II"),
    ("OEBPS/xhtml/14_6_Ai_as_a_Coworker.xhtml", "06-AI as a Coworker", "6: AI as a Coworker", "Part II"),
    ("OEBPS/xhtml/15_7_Ai_as_a_Tutor.xhtml", "07-AI as a Tutor", "7: AI as a Tutor", "Part II"),
    ("OEBPS/xhtml/16_8_Ai_as_a_Coach.xhtml", "08-AI as a Coach", "8: AI as a Coach", "Part II"),
    ("OEBPS/xhtml/17_9_Ai_as_Our_Future.xhtml", "09-AI as Our Future", "9: AI as Our Future", "Part II"),
    ("OEBPS/xhtml/18_Epilogue_Ai_as_Us.xhtml", "10-Epilogue AI as Us", "Epilogue: AI as Us", "尾声"),
    ("OEBPS/xhtml/19_Acknowledgments.xhtml", "11-Acknowledgments", "Acknowledgments", "附录"),
    ("OEBPS/xhtml/20_Notes.xhtml", "12-Notes", "Notes", "附录"),
    ("OEBPS/xhtml/21_About_the_Author.xhtml", "13-About the Author", "About the Author", "附录"),
]


def clean_html(html: str) -> str:
    # Remove OceanofPDF watermark div
    html = re.sub(
        r'<div[^>]*>\s*<p>\s*<a[^>]*oceanofpdf\.com[^>]*>.*?</a>\s*</p>\s*</div>',
        "",
        html,
        flags=re.IGNORECASE | re.DOTALL,
    )
    # Remove doc-endnotes role so pandoc does not drop unreferenced endnotes
    html = re.sub(r'\s+role="doc-endnotes"', "", html)
    # Remove "GO TO NOTE REFERENCE IN TEXT" back-links in Notes
    html = re.sub(r'<p class="link_to_text">.*?</p>', "", html, flags=re.DOTALL)
    # Remove pagebreak spans (self-closing or paired)
    html = re.sub(r'<span[^>]*epub:type="pagebreak"[^>]*/?>(\s*</span>)?', "", html)
    # Remove empty anchor spans like <span id="_idParaDest-6"/>
    html = re.sub(r'<span\s+id="[^"]*"\s*/>', "", html)
    # Remove empty <a> anchors used only as page/footnote targets if they wrap nothing
    html = re.sub(r'<a\s+id="[^"]*"\s*/>', "", html)
    return html


def clean_markdown(md: str) -> str:
    # Fix image paths: ../images/xxx.jpg -> img/xxx.jpg
    md = re.sub(r'\.\./images/([^\s)"\']+)', r'img/\1', md)
    # Remove raw wrapper divs left by pandoc (e.g. <div ...> or </div> on their own lines)
    md = re.sub(r'^\s*</?div[^>]*>\s*$', '', md, flags=re.MULTILINE)
    # Remove empty span tags like <span id="..."></span>
    md = re.sub(r'<span[^>]*>\s*</span>', '', md)
    # Remove inline <span ...>...</span> wrappers while keeping inner text
    md = re.sub(r'<span[^>]*>(.*?)</span>', r'\1', md, flags=re.DOTALL)
    # Clean HTML img tags if pandoc kept any (e.g. <img src="img/foo.jpg" ... />)
    def img_repl(m):
        tag = m.group(0)
        src_m = re.search(r'src="([^"]+)"', tag)
        alt_m = re.search(r'alt="([^"]*)"', tag)
        src = src_m.group(1) if src_m else ""
        alt = alt_m.group(1) if alt_m else ""
        src = re.sub(r'^\.\./images/', 'img/', src)
        return f"![{alt}]({src})"

    md = re.sub(r'<img\b[^>]*>', img_repl, md)
    # Collapse 3+ blank lines to 2
    md = re.sub(r'\n{3,}', '\n\n', md)
    return md.strip() + "\n"


def main():
    # Clean img dir first so we only have flat images from OEBPS/images/
    if IMG_DIR.exists():
        shutil.rmtree(IMG_DIR)
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    TMP_HTML_DIR.mkdir(parents=True, exist_ok=True)

    with zipfile.ZipFile(EPUB_PATH, "r") as z:
        # Extract all images flat into IMG_DIR
        img_count = 0
        for name in z.namelist():
            if name.startswith("OEBPS/images/") and not name.endswith("/"):
                filename = Path(name).name
                (IMG_DIR / filename).write_bytes(z.read(name))
                img_count += 1
        print(f"Extracted {img_count} images to {IMG_DIR}")

        # Convert each chapter
        for xhtml_path, out_stem, display_title, section in CHAPTERS:
            raw_html = z.read(xhtml_path).decode("utf-8")
            cleaned_html = clean_html(raw_html)
            tmp_file = TMP_HTML_DIR / (out_stem + ".html")
            tmp_file.write_text(cleaned_html, encoding="utf-8")

            res = subprocess.run(
                ["pandoc", str(tmp_file), "-f", "html", "-t", "gfm", "--wrap=none"],
                capture_output=True,
                text=True,
                encoding="utf-8",
                check=True,
            )
            md_body = clean_markdown(res.stdout)
            header = f"[[{PROJECT_PATH}/资料/{BOOK_NAME}/目录|← 目录]]\n\n"
            out_path = BOOK_DIR / f"{out_stem}.md"
            out_path.write_text(header + md_body, encoding="utf-8")
            print(f"Wrote {out_path.name} ({len(md_body)} chars)")

    # Generate 目录.md
    toc_lines = [
        "# Co-Intelligence: Living and Working with AI",
        "",
        "> 作者：Ethan Mollick · 出版社：Portfolio / Penguin（2024-04-02）",
        "",
    ]
    current_section = None
    for _, out_stem, display_title, section in CHAPTERS:
        if section != current_section:
            toc_lines.append(f"## {section}")
            toc_lines.append("")
            current_section = section
        toc_lines.append(f"- [[{PROJECT_PATH}/资料/{BOOK_NAME}/{out_stem}|{display_title}]]")
    toc_lines.append("")

    toc_path = BOOK_DIR / "目录.md"
    toc_path.write_text("\n".join(toc_lines), encoding="utf-8")
    print(f"Wrote {toc_path}")


if __name__ == "__main__":
    main()
