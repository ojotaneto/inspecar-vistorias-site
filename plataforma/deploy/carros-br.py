"""Importa catálogo local de carros e comerciais leves. fipeX CC0, sem preços."""
import csv, json, hashlib, pathlib, sys, subprocess, tempfile, unicodedata
from collections import defaultdict
ROOT='https://media.githubusercontent.com/media/fipex-labs/dataset/16e88b01c002cdcb2cc0324a52fe0264d67ce34d/2026/'
FILES={'12':'a9d3211b6a59062648dcc40d6794fa5a7f2ed774a282236fa6053b6474496885',
       '11':'e2876398d0f76b1bc59fc7110d0b9ae99bd340d2dba34fc0b47b5838de8bd4d8'}
def norm(s):
 return unicodedata.normalize('NFKD',s.strip().lower()).encode('ascii','ignore').decode()
def convert(path):
 cars=defaultdict(lambda:defaultdict(set))
 with open(path,encoding='utf-8-sig',newline='') as f:
  head=f.readline()
  f.seek(0)
  rows=csv.DictReader(f,delimiter=max(['\t',';',',','|'],key=head.count))
  for row in rows:
   row={norm(k):v.strip() for k,v in row.items() if k and v}
   if norm(row.get('tipo_veiculo','')) not in ('1','carros','carro','car','automovel','automoveis','cars','auto','comerciais leves','carros e comerciais leves'):continue
   brand,model=row['nome_marca'],row['nome_modelo']
   years=cars[brand][model]
   y=row.get('ano_modelo','').split('-')[0]
   if y.isdigit() and 1886<=int(y)<=2100: years.add(int(y))
 return [[k,[[m,sorted(v,reverse=True)] for m,v in sorted(d.items(),key=lambda e:norm(e[0]))]] for k,d in sorted(cars.items(),key=lambda e:norm(e[0]))]
def main():
 out=pathlib.Path(sys.argv[1])
 with tempfile.TemporaryDirectory() as folder:
  raw=pathlib.Path(folder)/'dados.csv'
  for month,sha in FILES.items():
   try:
    subprocess.run(['curl','--proto','=https','--proto-redir','=https','--max-time','60','--retry','1','--max-filesize','16000000','-fsSL',ROOT+month+'/fipex-prices.csv','-o',str(raw)],check=True)
    if hashlib.sha256(raw.read_bytes()).hexdigest()!=sha:raise ValueError('Arquivo divergente')
    data=convert(raw)
    models=sum(len(m) for _,m in data)
    years=sum(len(y) for _,m in data for _,y in m)
    if len(data)<60 or models<3000 or years<15000:raise ValueError('Amostra insuficiente')
    out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print(f'Catálogo fipeX {month}/2026. {len(data)} marcas, {models} modelos/versões, {years} combinações com ano.')
    return
   except Exception as e:print('Falha de importação',month,str(e),file=sys.stderr)
 raise SystemExit('Sem catálogo verificado. Instalação cancelada antes da troca de versão.')
if __name__=='__main__':main()
