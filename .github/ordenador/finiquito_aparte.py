"""Finiquitos rehechos aparte, desde los dos convenios y con fracciones exactas. No usa el código de la web.
   python3 finiquito_aparte.py CARPETA_DE_LA_WEB [semilla] [cuántos]      compara con el motor
   python3 finiquito_aparte.py --casos SALIDA.json [semilla] [cuántos]    escribe casos para probar la web publicada"""
import json, random, subprocess, sys
from collections import Counter
from datetime import date, timedelta
from fractions import Fraction as F

fx = lambda x: x if isinstance(x, F) else F(str(x))
def c(x):  # a céntimos, medio hacia arriba
    n = fx(x) * 100; k = n.numerator // n.denominator; return F(k + (1 if n - k >= F(1, 2) else 0), 100)
# base, peligrosidad, actividad, transporte, vestuario, quinquenio (BOE-A-2026-8569, anexos)
BOE = {2026: {'sin_arma': (1161.28, 24.08, 0, 137.81, 112.28, 45.86), 'con_arma': (1161.28, 179.90, 0, 137.81, 112.28, 45.86), 'escolta': (1161.28, 177.15, 0, 137.81, 115.67, 45.86),
              'explosivos': (1161.28, 210.55, 40.17, 137.81, 112.25, 45.86), 'fondos': (1227.74, 179.90, 210.19, 137.81, 113.27, 46.59), 'fondos*': (1285.55, 179.90, 210.19, 137.81, 114.56, 50.23),
              'tr_explo': (1227.74, 191.59, 152.44, 137.81, 113.27, 46.59), 'tr_explo*': (1285.55, 191.59, 152.44, 137.81, 114.56, 50.23), 'jefe_seguridad': (1823.83, 0, 0, 137.81, 0, 85.49), 'inspector': (1516.11, 0, 29.79, 137.81, 0, 57.84)},
       2027: {'sin_arma': (1201.92, 24.93, 0, 142.63, 116.21, 47.47), 'con_arma': (1201.92, 186.20, 0, 142.63, 116.21, 47.47), 'escolta': (1201.92, 183.36, 0, 142.63, 119.72, 47.47),
              'explosivos': (1201.92, 217.92, 41.58, 142.63, 116.18, 47.47), 'fondos': (1270.71, 186.20, 217.55, 142.63, 117.23, 48.22), 'fondos*': (1330.54, 186.20, 217.55, 142.63, 118.57, 51.99),
              'tr_explo': (1270.71, 198.30, 157.78, 142.63, 117.23, 47.99), 'tr_explo*': (1330.54, 198.30, 157.78, 142.63, 118.57, 51.74), 'jefe_seguridad': (1887.67, 0, 0, 142.63, 0, 88.48), 'inspector': (1569.17, 0, 30.84, 142.63, 0, 59.86)}}
# Totales anuales que publica el propio convenio: 15 veces lo que va en las pagas y 12 veces lo demás.
ANUAL = {2026: {'sin_arma': 20781.48, 'escolta': 23118.21, 'explosivos': 24180.72, 'fondos': 27280.41, 'fondos*': 28163.04, 'tr_explo': 26589.51, 'tr_explo*': 27472.14, 'inspector': 24842.22, 'jefe_seguridad': 29011.17},
         2027: {'sin_arma': 21508.83, 'escolta': 23927.40, 'explosivos': 25027.02, 'fondos': 28235.22, 'fondos*': 29148.75, 'tr_explo': 27520.17, 'tr_explo*': 28433.70, 'inspector': 25711.71, 'jefe_seguridad': 30026.61}}
for a in ANUAL:
    for k, t in ANUAL[a].items():
        b, p, ac, tr, v, _ = map(fx, BOE[a][k]); assert (b + p + ac) * 15 + (tr + v) * 12 == fx(t), (a, k)
ESC = {2026: F('312.99'), 2027: F('323.94')}
MEI = {2026: F('0.0015'), 2027: F('0.0017')}; MAX = {2026: F('5101.20'), 2027: F('5341.20')}; MINH = {2026: F('8.58'), 2027: F('9.04')}
AUX = dict(base=F('1235.35'), anual=F('17294.87'), resp=F('74.48'))  # BOE-A-2026-9577
DIA = timedelta(1)
# Por hora (artículos 43.a, 43.g y 43.h; anexo II): arma, noche y fin de semana o festivo. En transporte no hay plus de festivo.
ARMA = {2026: F('1.11'), 2027: F('1.15')}; FEST = {2026: F('1.02'), 2027: F('1.06')}
NOCHE = {2026: {'fondos': 1.27, 'tr_explo': 1.27, 'fondos*': 1.36, 'tr_explo*': 1.36}, 2027: {'fondos': 1.31, 'tr_explo': 1.31, 'fondos*': 1.41, 'tr_explo*': 1.40}}
def noche(k, a): return fx(NOCHE[a].get(k, {2026: 1.26, 2027: 1.30}[a]))
def pelig_mes(k, a, r, h):  # 43.a: con arma a ratos, lo mayor entre el mínimo y esas horas; como mucho, la del mes entero con arma
    p = fx(BOE[a][k][1]) * r
    return min(fx(BOE[a]['con_arma'][1]) * r, max(p, fx(h) * ARMA[a])) if h and k == 'sin_arma' else p

def cuota(base, tmp, a, extra=F(0)):  # las horas extra no van en contingencias comunes ni en el MEI: tienen su propio 4,70 %
    cc = base - extra; return c(cc * F('0.047')) + c(cc * MEI[a]) + c(base * (F('0.016') if tmp else F('0.0155'))) + c(base * F('0.001')) + c(extra * F('0.047'))
def quinquenios(i, hasta): return (hasta.year - i.year - (1 if hasta.month < i.month else 0)) // 5
def meses(i, f):  # las fracciones de mes cuentan como mes entero
    if f < i: return 0
    f += DIA; m = (f.year - i.year) * 12 + f.month - i.month; return m + (1 if f.day > i.day else 0)
def devengo(i, f, paga):  # partes de cada paga que aún no se han cobrado
    for y in range(i.year - 1, f.year + 2):
        a, b, cobro = {'julio': (date(y - 1, 7, 1), date(y, 6, 30), date(y, 7, 15)), 'navidad': (date(y, 1, 1), date(y, 12, 31), date(y, 12, 15)), 'marzo': (date(y, 1, 1), date(y, 12, 31), date(y + 1, 3, 15))}[paga]
        if f >= cobro and i <= cobro: continue
        if paga == 'navidad' and i > cobro and f >= date(y + 1, 12, 15): continue
        s, e = max(i, a), min(f, b)
        if e >= s: yield y, F((e - s).days + 1, (b - a).days + 1)

def finiquito(o):
    i, f = date.fromisoformat(o['inicio']), date.fromisoformat(o['fin']); a = f.year; aux = o['categoria'] == 'auxiliar'; k = o['categoria'] + ('*' if o['conductor'] else '')
    r = fx(o['horasContrato']) / 162 if o['jornada'] == 'parcial' else F(1); media = fx(o.get('mediaVariables') or 0); esc = ESC[a] if k == 'escolta' else F(0)
    if aux: b, p, ac, tr, v, ant = AUX['base'], F(0), F(0), F(0), F(0), F(0)
    else:
        b, p, ac, tr, v, qn = map(fx, BOE[a][k]); ant = c(quinquenios(i, f) * qn)
    resp = (AUX['resp'] if aux else b / 10) if o['responsable'] else F(0); ceuta = b / 4 if o['residencia'] else F(0)
    pm = F(0) if aux else pelig_mes(k, a, r, o.get('horasArma') or 0)  # la peligrosidad de un mes, ya según la jornada
    mes = (b + ac + esc + tr + v + ant + resp + ceuta) * r + pm; paga = c((b + ac + ant) * r + pm)
    # Art. 57.2 y 57.5: tabla, antigüedad y media de los pluses, entre 31. Auxiliares, art. 29.4: solo la tabla.
    vac = c(fx(o['diasVac']) * (b * r if aux else mes + media) / 31); J = {}
    for x in ('julio', 'navidad') if aux else ('julio', 'navidad', 'marzo'):
        J[x] = F(0)
        if o['prorrateadas'][x]: continue
        t = F(0)
        for y, parte in devengo(i, f, x):
            valor = paga
            if x == 'marzo' and y < a and y in BOE:  # generada el año anterior: con aquella tabla
                b0, p0, ac0, _, _, q0 = map(fx, BOE[y][k]); valor = c(b0 * r) + c(pelig_mes(k, y, r, o.get('horasArma') or 0)) + c(ac0 * r) + c(c(quinquenios(i, date(y, 12, 31)) * q0) * r)
            t += valor * parte
        J[x] = c(t)
    tmp = o['motivo'] in ('temporal', 'sustitucion'); sueldo = ssSueldo = var = F(0)
    if o['ultimoMes']:
        # Lo que falta por cobrar de ese mes: noches, festivos y horas extra (artículo 53), cada una con su importe por hora.
        h = {x: fx(y) for x, y in (o.get('ultimoMesHoras') or dict(noche=0, festivo=0, extra=0)).items()}
        if aux: hx = c((AUX['anual'] + resp * 12) / 1782); nn, ff = F('0.77'), F('0.22')
        elif k in ('jefe_seguridad', 'inspector'): hx = nn = ff = F(0)
        else: hx = c(((b + p + ac + ant) * 15 + (esc + ceuta) * 12) / 1782) + (c(b / 10 / 162) if o['responsable'] else 0); nn, ff = noche(k, a), F(0) if k[:2] in ('fo', 'tr') else FEST[a]
        ex = c(h['extra'] * hx); var = c(h['noche'] * nn) + c(h['festivo'] * ff) + ex
        d0 = max(i, f.replace(day=1)); n = (f - d0).days + 1; parte = F(1) if d0.day == 1 and (f + DIA).day == 1 else min(F(1), F(n, 30))
        sueldo = c((mes + sum(1 for x in J if o['prorrateadas'][x]) * paga / 12) * parte); base = c((mes + len(J) * paga / 12) * parte) + var
        if o['jornada'] == 'parcial': base = max(base, c((fx(o['horasContrato']) * parte + h['extra']) * MINH[a])); ex = F(0)  # las complementarias cotizan como las demás
        base = min(base, MAX[a]); ssSueldo = cuota(base, tmp, a, min(ex, base))
    liq = vac + sum(J.values()) + sueldo + var; ssVac = cuota(vac, tmp, a); irpf = c(liq * fx(o['irpf']) / 100)
    anual = c((AUX['anual'] + resp * 12) * r + media * 12) if aux else c(((b + ac + esc + ant + resp + ceuta) * r + pm) * 12 + paga * 3 + media * 12)
    dia = anual / 365; m = o['motivo']; ind = F(0)
    if m == 'temporal': ind = c(dia * 12 * ((f - i).days + 1) / 365)
    if m == 'objetivo': ind = c(dia * min(F(360), F(20 * meses(i, f), 12)))
    if m == 'improcedente':
        corte = date(2012, 2, 12); v1 = F(45 * meses(i, min(f, corte - DIA)), 12) if i < corte else F(0); v2 = F(33 * meses(max(i, corte), f), 12)
        ind = c(dia * (min(v1 + v2, F(720)) if v1 <= 720 else min(v1, F(1260))))
    irpfInd = c(ind * fx(o['irpf']) / 100) if m == 'temporal' else F(0)
    return dict(vacaciones=vac, julio=J['julio'], navidad=J['navidad'], marzo=J.get('marzo', F(0)), sueldo=sueldo, variables=var, ssSueldo=ssSueldo, liqBruta=liq, ssVac=ssVac, irpfLiq=irpf, salarioAnual=anual, indem=ind, total=liq - ssVac - ssSueldo - irpf + ind - irpfInd)

def casos(cuantos):
    cats = ['sin_arma', 'con_arma', 'escolta', 'explosivos', 'fondos', 'fondos*', 'tr_explo', 'tr_explo*', 'jefe_seguridad', 'inspector', 'auxiliar']; O = []
    for _ in range(cuantos):
        k = random.choice(cats); aux = k == 'auxiliar'; mando = k in ('jefe_seguridad', 'inspector'); fin = date(2026, 1, 1) + timedelta(random.randrange(365 if aux else 730)); ini = fin - timedelta(int(random.choice([20, 200, 900, 3000, 6000, 9500]) * random.random())); par = random.random() < .35
        O.append(dict(categoria=k.rstrip('*'), conductor=k.endswith('*'), jornada='parcial' if par else 'completa', horasContrato=random.choice([40, 60.5, 81, 100, 120, 121.5, 150]) if par else 0, responsable=not mando and random.random() < .2, residencia=not aux and random.random() < .12,
                      inicio=str(ini), fin=str(fin), diasVac=random.choice([0, 5, 6.5, 12.33, 20, 31]), prorrateadas={x: random.random() < .4 for x in ('julio', 'navidad', 'marzo')}, motivo=random.choice(['voluntaria', 'temporal', 'sustitucion', 'objetivo', 'improcedente']),
                      irpf=random.choice([0, 2, 7.5, 10, 15]), ultimoMes=random.random() < .5, mediaVariables=random.choice([0, 37.5, 62, 75.6, 120, 333.33, 1200])))
        if k == 'sin_arma' and random.random() < .5: O[-1]['horasArma'] = random.choice([5, 12, 21.7, 24.5, 40, 60, 80, 97.33, 120, 161.5, 200])
        if not mando and random.random() < .7: O[-1]['ultimoMesHoras'] = dict(noche=random.choice([0, 8, 16.5, 40, 72, 96.25]), festivo=random.choice([0, 8, 15.75, 24, 48]), extra=random.choice([0, 0, 2, 8, 12.5, 30, 60]))
    return O

if __name__ == '__main__':
    A = sys.argv[1:]; escribe = A[0] == '--casos'
    if escribe: A = A[1:]
    random.seed(int(A[1]) if len(A) > 1 else 5); O = casos(int(A[2]) if len(A) > 2 else 12000)
    if escribe:
        K = ['vacaciones', 'julio', 'navidad', 'marzo', 'sueldo', 'indem', 'total']
        json.dump([['calcularFiniquito', o, [f'{float(R[x]):.2f}' for x in K], K] for o in O for R in [finiquito(o)]], open(A[0], 'w')); print('escritos', len(O)); raise SystemExit
    js = "const C=require(process.argv[1]+'/calculator-engine.js');const O=JSON.parse(require('fs').readFileSync(0));process.stdout.write(JSON.stringify(O.map(o=>{try{return C.calcularFiniquito(o)}catch(e){return {error:e.message}}})))"
    M = json.loads(subprocess.run(['node', '-e', js, A[0]], input=json.dumps(O), capture_output=True, text=True, check=True).stdout); mal = Counter(); ej = []; er = Counter()
    for o, m in zip(O, M):
        if 'error' in m: er[m['error'][:70]] += 1; continue
        for x, y in finiquito(o).items():
            if x == 'variables': m[x] = m[x]['total']
            if c(m[x]) != c(y):
                mal[x] += 1
                if len(ej) < 5: ej.append((x, m[x], float(y), {u: w for u, w in o.items() if w}))
    print('finiquitos', len(O), 'con arma a ratos', sum(1 for o in O if o.get('horasArma')), 'con horas del último mes', sum(1 for o in O if o['ultimoMes'] and o.get('ultimoMesHoras')), 'con media', sum(1 for o in O if o['mediaVariables']), 'a jornada parcial', sum(1 for o in O if o['jornada'] == 'parcial'), 'diferencias', dict(mal), dict(er))
    for e in ej: print('  ', e)
    raise SystemExit(1 if mal or er else 0)
