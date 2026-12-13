"""مشغّل اختبارات المتصفح (Playwright + محاكاة Firebase). يُشغَّل محليًا أو في GitHub Actions:
   E2E_BROWSER=webkit E2E_DEVICE="iPhone 13" python tests/e2e/run_e2e.py
   يفشل عند أي استثناء أو أخطاء JS أو عند غياب النتيجة المتوقعة. لا يختبر Firebase الحقيقي."""
import os, re, subprocess, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
BROWSER = os.environ.get('E2E_BROWSER', 'chromium'); DEVICE = os.environ.get('E2E_DEVICE', '')
CHECKS = {
 't_all.py': [r'lesson quiz btn: True', r'bank after bulk: 4', r'book review: مراجعة التقسيم: 2 وحدة · 3 درسًا', r'mode saved:.*"mode":"free"', r'link doc: \["links/par1_u1"\] code used: True', r'scoped stats: \[\[1,1,1,50\]\]', r'gen code: \[\'u1\.'],
 't_bank.py': [r'history rows: True', r'lesson quiz btn:', r'result: النتيجة 3/6'],
 'sbtest.py': [r'restored \[\{"10\|l9":1\}', r'other-account msg: هذه النسخة تخص حسابًا آخر.*done after: \{\}', r'tampered msg: الملف تالف.*done after: \{\}'],
 't_sweep.py': [r'issues: 0'],
 't_pdf.py text': [r'الوحدة الثانية: الجبر', r'errors \[\]'],
 't_pdf.py scan': [r'OCR لـ 2', r'الوحدة الأولى', r'errors \[\]'],
}
if BROWSER == 'chromium': CHECKS['vtest.py'] = [r'resumed at 22', r'after end lesson = l2', r'done flag \{"10\|l1":1\}']
env = dict(os.environ, E2E_QUICK='1')
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.5)
work = tempfile.mkdtemp(); fails = 0
try:
    for name, pats in CHECKS.items():
        parts = name.split(); t0 = time.time()
        r = subprocess.run([sys.executable, os.path.join(HERE, parts[0])] + parts[1:], cwd=work, env=env, capture_output=True, text=True, timeout=900)
        out = r.stdout + r.stderr; bad = []
        if r.returncode != 0 or 'Traceback' in out: bad.append('استثناء')
        if re.search(r"errors \[['\"]", out): bad.append('أخطاء JS')
        for p in pats:
            if not re.search(p, out, re.S): bad.append('غائب: ' + p)
        print(('PASS' if not bad else 'FAIL'), f'[{BROWSER} {DEVICE}]', name, f'{time.time()-t0:.0f}s', '; '.join(bad))
        if bad: fails += 1; print(out[-1500:])
finally:
    srv.terminate()
sys.exit(1 if fails else 0)
