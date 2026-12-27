"""Importa catálogo local de carros e comerciais leves. fipeX CC0, sem preços."""
import csv, json, hashlib, pathlib, sys, unicodedata
from collections import defaultdict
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
 # Fonte fipeX CC0, 08/2026, https://github.com/fipex-labs/dataset/tree/main/2026/08
 # A instalação usa o JSON versionado. Este comando apenas reproduz o arquivo.
 if len(sys.argv)!=3:raise SystemExit('Uso: python3 deploy/carros-br.py fipex-prices.csv public/carros-br.json')
 source,out=map(pathlib.Path,sys.argv[1:])
 if hashlib.sha256(source.read_bytes()).hexdigest()!='e5029f71ae0222974e77f4532933d3ce859053ed48cbbee2d4045f0618b7dac3':
  raise SystemExit('O arquivo não corresponde ao catálogo de agosto de 2026.')
 data=convert(source)
 assert len(data)==107 and sum(len(m) for _,m in data)==7351
 out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
if __name__=='__main__':main()
