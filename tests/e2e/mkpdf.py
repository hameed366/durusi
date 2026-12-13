import asyncio
from playwright.async_api import async_playwright
HTML="""<html dir="rtl" lang="ar"><body style="font-family:'Noto Naskh Arabic','Amiri',sans-serif;font-size:14pt">
<h1 style="font-size:30pt">الوحدة الأولى: الأعداد</h1>
<h2 style="font-size:20pt">الدرس الأول: الأعداد الصحيحة</h2>
<p>الأعداد الصحيحة تشمل الأعداد الموجبة والسالبة والصفر. نستخدمها في قياس درجات الحرارة.</p>
<p>مثال: درجة الحرارة في الكويت صيفًا تتجاوز ٤٥ درجة مئوية.</p>
<h2 style="font-size:20pt">الدرس الثاني: المقارنة</h2>
<p>نقارن بين عددين صحيحين باستخدام خط الأعداد.</p>
<div style="page-break-before:always"></div>
<h1 style="font-size:30pt">الوحدة الثانية: الجبر</h1>
<h2 style="font-size:20pt">الدرس الأول: المقادير</h2>
<p>المقدار الجبري يحتوي على متغيرات وأعداد وعمليات.</p>
<p style="text-align:center">٢</p>
</body></html>"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch();pg=await b.new_page();await pg.set_content(HTML);await pg.pdf(path='book_text.pdf',format='A4',margin={'top':'30mm','bottom':'30mm','left':'20mm','right':'20mm'});await b.close()
asyncio.run(main())
