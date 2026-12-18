"""Builds src/*.html from src/parts/*.part. Run: python3 docs/interview-prep/assemble.py && node docs/interview-prep/build.js"""
import re
from pathlib import Path

P = Path(__file__).parent / "src" / "parts"
OUT = Path(__file__).parent / "src"
read = lambda name: (P / name).read_text()

def cat(*names):
    return "".join(read(n) for n in names)

# 01 Playwright, 02 GenAI, 03 API (Java / REST Assured)
def vivid(html):
    """Colourful edition: vivid.css + code highlighter, and every chapter (each <h2>) wrapped in
    <section class="ch tN"> so headings, tables and call-outs take that chapter's colour."""
    html = html.replace('href="style.css"', 'href="vivid.css"')
    body_end = html.rindex("</body>")
    head, rest = html[:html.index("<h2")], html[html.index("<h2"):body_end]
    chunks = re.split(r"(?=<h2[ >])", rest)
    out = []
    for chunk in chunks:
        if not chunk.strip():
            continue
        m = re.match(r'<h2[^>]*data-n="(\w+)"', chunk)
        n = m.group(1) if m else "B"
        theme = 1 if n == "A" else 7 if n == "B" else int(n) % 8 + 1
        out.append(f'<section class="ch t{theme}">{chunk}</section>\n')
    return head + "".join(out) + '<script src="hl.js"></script>\n' + html[body_end:]

pw = cat("01a.part", "01b.part", "01c.part", "01d.part", "01e.part").replace("<!--CAPSTONE-->", read("01f.part"))
(OUT / "01-playwright-typescript-mcp.html").write_text(vivid(pw))
(OUT / "02-genai-llm-agentic-qe.html").write_text(cat("02a.part", "02b.part", "02c.part", "02d.part"))
(OUT / "03-api-testing-postman-restassured.html").write_text(cat("03a.part", "03b.part", "03c.part", "03d.part", "03e.part"))

# 04 API (C# / RestSharp): own header, shared theory + Postman, C# automation, shared concept/Postman Q&A
a = read("03a.part")
theory = a[a.index("<!-- ====", a.index("</ul>\n<p><b>Part D")):]
theory = theory.replace("REST Assured test)", "RestSharp test)")
b = read("03b.part")
i = b.index("<li><b>JSONPath / GPath</b>")
j = b.index("</table></li>", i) + len("</table></li>")
b = b[:i] + """<li><b>JSONPath</b> (C#: Newtonsoft <code>SelectToken</code> supports it; System.Text.Json uses <code>JsonNode</code> indexers):
<table>
<tr><th>JSONPath</th><th>JsonNode (System.Text.Json)</th><th>Result</th></tr>
<tr><td><code>$.page</code></td><td><code>root["page"]</code></td><td>1</td></tr>
<tr><td><code>$.data[0].name</code></td><td><code>root["data"][0]["name"]</code></td><td>"Mohan"</td></tr>
<tr><td><code>$.data[*].name</code></td><td><code>root["data"].AsArray().Select(n =&gt; n["name"])</code></td><td>["Mohan", "Ravi"]</td></tr>
<tr><td><code>$.data[?(@.id == 2)].email</code></td><td>LINQ <code>.First(n =&gt; (int)n["id"] == 2)["email"]</code></td><td>"ravi@test.com"</td></tr>
<tr><td><code>$.data[?(@.active == true)].name</code></td><td>LINQ <code>.Where(n =&gt; (bool)n["active"])</code></td><td>["Mohan"]</td></tr>
<tr><td><code>$.data[0].skills[1]</code></td><td><code>root["data"][0]["skills"][1]</code></td><td>"Java"</td></tr>
<tr><td><code>$.support.url</code></td><td><code>root["support"]["url"]</code></td><td>nested field</td></tr>
</table></li>""" + b[j:]
b = b.replace("REST Assured reads it with XmlPath (<code>user.id</code>)",
              "in C# read it with <code>XDocument</code> (<code>doc.Root.Element(\"id\").Value</code>)")
e = read("03e.part")
shared_qa = e[e.index('<h2 class="page">Part D'):e.index("<h3>D.3 REST Assured</h3>")]
shared_qa = shared_qa.replace("Postman vs REST Assured", "Postman vs RestSharp").replace(
    "REST Assured is better for a maintainable, version-controlled automation framework – complex logic, reuse, POJOs, data-driven tests, parallel runs and integration with UI tests in the same Java project.",
    "RestSharp + NUnit is better for a maintainable, version-controlled automation framework – complex logic, reuse, typed models, data-driven tests, parallel runs and integration with Selenium C# UI tests in the same solution.")
(OUT / "04-api-testing-csharp-restsharp.html").write_text(
    read("04a.part") + theory + b + read("03c.part") + read("04c.part") + read("04d.part") + shared_qa + read("04e.part"))
(OUT / "05-ai-quality-redteaming-profile.html").write_text(vivid(cat("05a.part", "05b.part", "05c.part", "05d.part")))
print("assembled 01-05")
