"""Group-disjoint strength regression, calibration and portable inference."""
import hashlib, json, math, zipfile, urllib.request, base64
from pathlib import Path
import numpy as np
import xlrd
from sklearn.model_selection import GroupShuffleSplit, GroupKFold, KFold
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.base import clone

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://archive.ics.uci.edu/static/public/165/concrete+compressive+strength.zip'
SHA = 'dad85d14de8aee4e07479daa774e6b569a313715b71a3b92c95a07cf91c2c9a7'
COLUMNS = ['Cement','Blast Furnace Slag','Fly Ash','Water','Superplasticizer',
           'Coarse Aggregate','Fine Aggregate','Age','Concrete compressive strength']
SEED = 42

def load():
    path = ROOT/'data/uci.zip'
    path.parent.mkdir(exist_ok=True)
    raw = path.read_bytes() if path.exists() else urllib.request.urlopen(URL,timeout=45).read()
    if hashlib.sha256(raw).hexdigest()!=SHA:
        raise ValueError('Unexpected source checksum')
    if not path.exists():
        path.write_bytes(raw)
    with zipfile.ZipFile(path) as z:
        sheet = xlrd.open_workbook(file_contents=z.read('Concrete_Data.xls')).sheet_by_index(0)
    if sheet.ncols!=9 or not all(a.startswith(b) for a,b in zip(sheet.row_values(0),COLUMNS)):
        raise ValueError('Unexpected columns')
    a = np.array([sheet.row_values(i) for i in range(1,sheet.nrows)],float)
    if not np.isfinite(a).all() or a.min()<0 or a[:,7:].min()<=0:
        raise ValueError('Missing or invalid values')
    return a

def split(x):
    _,g = np.unique(x[:,:7],axis=0,return_inverse=True)
    dev,test = next(GroupShuffleSplit(n_splits=1,test_size=.2,random_state=SEED).split(x,groups=g))
    fit,cal = next(GroupShuffleSplit(n_splits=1,test_size=.25,random_state=43).split(x[dev],groups=g[dev]))
    return g, dev[fit], dev[cal], test

def blocks(values,groups):
    return np.array([values[groups==k].max() for k in np.unique(groups)])

def radius(scores,level=.90):
    rank=math.ceil((len(scores)+1)*level)
    if rank>len(scores) or not 0<level<1:
        raise ValueError('Insufficient groups or invalid confidence')
    return float(np.sort(scores)[rank-1])

def cv(model,x,y,g,random_rows=False):
    splitter=KFold(5,shuffle=True,random_state=42).split(x) if random_rows else GroupKFold(5).split(x,y,g)
    folds=[]
    for a,b in splitter:
        pred=clone(model).fit(x[a],y[a]).predict(x[b])
        folds.append([float(abs(pred-y[b]).mean()),len(set(g[a]) & set(g[b]))])
    return dict(mae=float(np.mean([r[0] for r in folds])),folds=folds)

def export(model):
    if isinstance(model,DummyRegressor):
        return dict(constant=float(model.constant_[0,0]))
    if not isinstance(model,ExtraTreesRegressor):
        scaler,reg=model.steps[0][1],model.steps[1][1]
        coef=reg.coef_/scaler.scale_
        return dict(weights=coef.tolist(),bias=float(reg.intercept_-coef@scaler.mean_))
    forest=[]
    for estimator in model.estimators_:
        t=estimator.tree_
        forest.append([[int(t.feature[i]),float(t.threshold[i]),int(t.children_right[i])]
                        if t.children_left[i]!=-1 else [float(t.value[i,0,0])]
                        for i in range(t.node_count)])
    return dict(forest=forest)

def stats(e,q):
    return dict(n=len(e),mae=float(e.mean()),rmse=float(np.sqrt(np.mean(e**2))),coverage=float(np.mean(e<=q)))

def train(a):
    x,y=a[:,:8],a[:,8]
    g,tr,ca,te=split(x)
    candidates={'Median':DummyRegressor(strategy='median'),'Ridge':make_pipeline(StandardScaler(),Ridge(alpha=1)),
                'ExtraTrees':ExtraTreesRegressor(n_estimators=128,random_state=SEED,n_jobs=1)}
    scores={name:cv(m,x[tr],y[tr],g[tr]) for name,m in candidates.items()}
    best=min(scores,key=lambda k:scores[k]['mae'])
    model=candidates[best]
    report=dict(seed=SEED,source=URL,sha256=SHA,columns=COLUMNS,
                duplicate_rows=len(a)-len(np.unique(a,axis=0)),missing=0,rows=len(x),
                split={k:[len(v),len(set(g[v]))] for k,v in zip(['train','calibration','test'],[tr,ca,te])},
                cv=scores,winner=best,without_age=cv(model,x[tr,:7],y[tr],g[tr]),
                random_rows=cv(model,x[tr],y[tr],g[tr],True))
    model.fit(x[tr],y[tr])
    q=radius(blocks(abs(model.predict(x[ca])-y[ca]),g[ca]))
    pred=model.predict(x[te])
    e=abs(pred-y[te])
    b=blocks(e,g[te])
    age=x[te,7]
    report.update(radius=q,width=2*q,group_hits=int(sum(b<=q)),group_coverage=float(np.mean(b<=q)),
                  test=stats(e,q),age_bands={k:stats(e[m],q) for k,m in
                  [('1-7',age<=7),('8-28',(age>7)&(age<=28)),('29+',age>28)] if m.any()})
    rows=[[int(g[j])+1,*a[j].tolist(),float(p)] for j,p in zip(te,pred)]
    report['worst']=rows[e.argmax()]
    mixes=[]
    for group in sorted(set(g[te]),key=lambda i:(-sum(g[te]==i),i)):
        base=x[te[g[te]==group][0],:7]
        days=sorted(set([1,3,7,14,28,56,90,180,365]+age[g[te]==group].tolist()))
        yh=model.predict(np.array([[*base,d] for d in days]))
        mixes.append(dict(id=int(group)+1,x=base.tolist(),curve=list(zip(days,yh.tolist()))))
    return dict(report=report,rows=rows,mixes=mixes,model=export(model),
                low=x[tr].min(axis=0).tolist(),high=x[tr].max(axis=0).tolist(),
                split_ids={k:sorted((np.unique(g[v])+1).tolist()) for k,v in zip(['train','calibration','test'],[tr,ca,te])})

def build(bundle):
    src=ROOT/'web'
    out=ROOT/'dist'
    out.mkdir(exist_ok=True)
    html=(src/'template.html').read_text(encoding='utf8')
    for key,v in [('STYLE',(src/'style.css').read_text(encoding='utf8')),
                  ('LICENSE',(src/'manrope.txt').read_text()),('FONT',base64.b64encode((src/'manrope.woff2').read_bytes()).decode()),
                  ('DATA',json.dumps(bundle,separators=(',',':'),allow_nan=False)),('SCRIPT',(src/'app.js').read_text(encoding='utf8'))]:
        html=html.replace('@@'+key,v)
    for folder in (out, ROOT/'docs'):
        folder.mkdir(exist_ok=True)
        (folder/'index.html').write_bytes(html.encode('utf8'))

def run():
    data=train(load())
    folder=ROOT/'reports'
    folder.mkdir(exist_ok=True)
    for k in ('report','split_ids','rows','mixes'):
        (folder/(('metrics' if k=='report' else k)+'.json')).write_text(json.dumps(data[k],indent=2))
    print(json.dumps(data['report'],indent=1))
    if (ROOT/'web/template.html').exists():
        build(data)

if __name__=='__main__':
    run()
