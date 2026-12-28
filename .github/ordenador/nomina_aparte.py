"""Nóminas y pagas extra del vigilante rehechas aparte, desde el convenio y con fracciones exactas: arma a ratos, radioscopia,
   aeropuerto y lo de siempre. No usa el código de la web.
   python3 nomina_aparte.py CARPETA_DE_LA_WEB [semilla] [cuántos]      compara con el motor
   python3 nomina_aparte.py --casos SALIDA.json [semilla] [cuántos]    escribe casos para probar la web publicada"""
import json, random, subprocess, sys
from collections import Counter
from datetime import date, timedelta
from fractions import Fraction as F
from finiquito_aparte import ARMA, BOE, DIA, ESC, FEST, MAX, MINH, c, cuota, fx, noche, pelig_mes, quinquenios
# Anexo II, apartados 6 a 9: euros por hora de trabajo efectivo.
RADIO = {2026: F('0.21'), 2027: F('0.22')}; AERO = {2026: F('0.82'), 2027: F('0.85')}; RX_AERO = {2026: F('1.46'), 2027: F('1.51')}; FILTRO = {2026: F('0.74'), 2027: F('0.77')}

def nomina(o):
    a = o['anio']; k = o['categoria'] + ('*' if o['conductor'] else ''); b, p, ac, tr, v, qn = map(fx, BOE[a][k]); esc = ESC[a] if k == 'escolta' else F(0)
    parcial = o['jornada'] == 'parcial'; hp = fx(o['horasContrato']) if parcial else F(162); r = hp / 162; D, M, horas = o['diasVac'], o['diasMes'], fx(o['horas'])
    hj = c(horas + c(D * hp / 31)); fa = hj / hp if parcial and hj < hp else F(1); f = r * fa
    ant = c(o['anios'] // 5 * qn); ceuta = b / 4 if o['residencia'] else F(0); resp = b / 10 if o['responsable'] else F(0)
    # 43.a: con arma a ratos, lo mayor entre el mínimo garantizado y esas horas. La parte de los días de vacaciones va en proporción.
    h = fx(o.get('horasArma') or 0) if k == 'sin_arma' else F(0); mes_arma = h * (F(M, M - D) if 0 < D < M else 1); pel = c(p * f); a_ratos = h > 0 and c(mes_arma * ARMA[a]) > pel
    if a_ratos: pel = c(h * ARMA[a])
    # 43.e y 43.f: por hora; la radioscopia de aeropuerto y el filtro, juntos, hasta el importe de la primera por toda la jornada.
    q = {x: fx(y) for x, y in (o.get('horasPlus') or {}).items()} if k in ('sin_arma', 'con_arma') else {}
    hx = max(F(0), hj - hp); vh = c(((b + p + ac + ant) * 15 + (esc + ceuta) * 12) / 1782) + (c(b / 10 / 162) if o['responsable'] else 0); extra = c(hx * vh)
    rx, fi, tope = c(q.get('radioaero', 0) * RX_AERO[a]), c(q.get('filtro', 0) * FILTRO[a]), c((hp + hx) * RX_AERO[a]); fi = max(F(0), min(fi, tope - rx))
    por_hora = c(q.get('radio', 0) * RADIO[a]) + c(q.get('aero', 0) * AERO[a]) + rx + fi
    noc = c(fx(o['horasNoche']) * noche(k, a)); fes = F(0) if k[:2] in ('fo', 'tr') else c(fx(o['horasFestivo']) * FEST[a])
    vac = c((noc + fes + por_hora + (pel if a_ratos else 0)) * D / (M - D)) if 0 < D < M else F(0)
    # Art. 45: base, peligrosidad (en proporción al tiempo con arma), actividad y antigüedad.
    pm = min(fx(BOE[a]['con_arma'][1]), max(p, mes_arma * ARMA[a] / f)) if h else p
    paga = c((b + ac + ant + pm) * r); pro = c(o['pagas'] * paga * fa / 12)
    bruto = c(b * f) + pel + c(ac * f) + c(esc * f) + c(tr * f) + c(v * f) + c(ant * f) + c(resp * f) + c(ceuta * f) + c(fx(o['plusServicio'])) + vac + extra + noc + fes + por_hora + pro
    base = bruto + c((3 - o['pagas']) * paga * fa / 12)
    if parcial: base = max(base, c(horas * MINH[a]))
    base = min(base, MAX[a]); ss = cuota(base, o['contrato'] == 'temporal', a, F(0) if parcial else min(extra, base)); irpf = c(bruto * fx(o['irpf']) / 100)
    return dict(pelig=pel, porHora=por_hora, vacPlus=vac, extra=extra, basePaga=paga, prorrata=pro, bruto=bruto, baseCotizacion=base, ss=ss, irpf=irpf, neto=bruto - ss - irpf)

def paga(o):
    y = o['cobro']; k = o['categoria'] + ('*' if o['conductor'] else ''); d, e, t = {'marzo': (date(y - 1, 1, 1), date(y - 1, 12, 31), y - 1), 'julio': (date(y - 1, 7, 1), date(y, 6, 30), y), 'navidad': (date(y, 1, 1), date(y, 12, 31), y)}[o['paga']]
    i = date.fromisoformat(o['inicio']); r = fx(o['horasContrato']) / 162 if o['jornada'] == 'parcial' else F(1)
    b, p, ac, _, _, qn = map(fx, BOE[t][k]); pel = c(pelig_mes(k, t, r, o.get('horasArma') or 0))
    completa = c(b * r) + pel + c(ac * r) + c(c(quinquenios(i, e) * qn) * r) + c(fx(o['plus'])); bruto = c(completa * ((e - max(i, d)).days + 1) / ((e - d).days + 1)); irpf = c(bruto * fx(o['irpf']) / 100)
    return dict(pelig=pel, completa=completa, bruto=bruto, irpf=irpf, neto=bruto - irpf, mensual=c(completa / 12))

def casos(cuantos):
    cats = ['sin_arma'] * 12 + ['con_arma'] * 3 + ['escolta', 'explosivos', 'fondos', 'fondos*', 'tr_explo', 'tr_explo*']; N, P = [], []; R = random
    for _ in range(cuantos):
        k = R.choice(cats); par = R.random() < .35; hc = R.choice([40, 60.5, 81, 100, 120, 121.5, 150]) if par else 0; M = R.choice([28, 30, 31]); D = R.choice([0, 0, 0, 3, 7, 10, 15, 21, 27])
        horas = round(R.choice([hc or 162, (hc or 162) * R.random(), (hc or 162) * (1 + R.random() / 3)]) * (1 - D / 31), 2); parte = lambda: R.choice([horas, round(horas * R.random(), 2), float(int(horas * R.random()))])
        o = dict(categoria=k.rstrip('*'), conductor=k.endswith('*'), anio=R.choice([2026, 2027]), jornada='parcial' if par else 'completa', horasContrato=hc, contrato=R.choice(['indefinido', 'temporal']), responsable=R.random() < .2, residencia=R.random() < .12,
                 plusServicio=R.choice([0, 0, 30, 125.5, 650]), anios=R.choice([0, 0, 3, 5, 12, 26]), horas=horas, horasNoche=R.choice([0, parte()]), horasFestivo=R.choice([0, parte()]), diasVac=D, diasMes=M, mediaPlusVac=0, pagas=R.choice([0, 1, 2, 3]), irpf=R.choice([0, 2, 7.5, 12, 15]))
        if k == 'sin_arma' and R.random() < .6: o['horasArma'] = parte()
        if k in ('sin_arma', 'con_arma') and R.random() < .6:
            aero = parte(); o['horasPlus'] = dict(radio=R.choice([0, parte()]), aero=aero, radioaero=R.choice([0, aero, round(aero * R.random(), 2)]), filtro=R.choice([0, aero, round(aero * R.random(), 2)]))
        N.append(o)
        x, y = R.choice([('marzo', 2027), ('julio', 2026), ('julio', 2027), ('navidad', 2026), ('navidad', 2027)]); fin = {'marzo': date(y - 1, 12, 31), 'julio': date(y, 6, 30), 'navidad': date(y, 12, 31)}[x]
        q = dict(categoria=k.rstrip('*'), conductor=k.endswith('*'), jornada=o['jornada'], horasContrato=hc, paga=x, cobro=y, inicio=str(fin - timedelta(int(R.choice([200, 900, 3000, 9000]) * R.random()))), irpf=o['irpf'], plus=R.choice([0, 0, 45.5]))
        if k == 'sin_arma' and R.random() < .6: q['horasArma'] = R.choice([5, 12, 21.7, 24.5, 40, 60, 97.33, 161.5, 200])
        P.append(q)
    return N, P

if __name__ == '__main__':
    A = sys.argv[1:]; escribe = A[0] == '--casos'
    if escribe: A = A[1:]
    random.seed(int(A[1]) if len(A) > 1 else 5); N, P = casos(int(A[2]) if len(A) > 2 else 12000)
    if escribe:
        KN, KP = ['pelig', 'vacPlus', 'extra', 'prorrata', 'bruto', 'ss', 'neto'], ['pelig', 'completa', 'bruto', 'neto']
        L = [['calcularNomina', o, [f'{float(R[x]):.2f}' for x in KN], KN] for o in N for R in [nomina(o)]] + [['calcularPaga', o, [f'{float(R[x]):.2f}' for x in KP], KP] for o in P[:len(P) // 4] for R in [paga(o)]]
        json.dump(L, open(A[0], 'w')); print('escritos', len(L)); raise SystemExit
    js = "const C=require(process.argv[1]+'/calculator-engine.js');const [N,P]=JSON.parse(require('fs').readFileSync(0));const t=(f,o)=>{try{return f(o)}catch(e){return {error:e.message}}};process.stdout.write(JSON.stringify([N.map(o=>t(C.calcularNomina,o)),P.map(o=>t(C.calcularPaga,o))]))"
    M = json.loads(subprocess.run(['node', '-e', js, A[0]], input=json.dumps([N, P]), capture_output=True, text=True, check=True).stdout); malo = 0
    for nombre, O, R, fn in (('nóminas', N, M[0], nomina), ('pagas extra', P, M[1], paga)):
        mal = Counter(); ej = []; er = Counter()
        for o, m in zip(O, R):
            if 'error' in m: er[m['error'][:90]] += 1; continue
            if 'porHora' in m: m['porHora'] = m['porHora']['total']
            for x, y in fn(o).items():
                if c(m[x]) != c(y):
                    mal[x] += 1
                    if len(ej) < 5: ej.append((x, m[x], float(y), {u: w for u, w in o.items() if w}))
        print(nombre, len(O), 'con arma a ratos', sum(1 for o in O if o.get('horasArma')), 'con radioscopia o aeropuerto', sum(1 for o in O if any((o.get('horasPlus') or {}).values())), 'diferencias', dict(mal), dict(er))
        for e in ej: print('  ', e)
        malo += len(mal) + len(er)
    raise SystemExit(1 if malo else 0)
