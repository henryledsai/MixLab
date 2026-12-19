import numpy as np
import pytest
from src import lab

def synthetic():
    rng=np.random.default_rng(2)
    mix=np.repeat(rng.uniform(1,100,(70,7)),2,axis=0)
    ages=np.tile([7,28],70)
    return np.column_stack((mix,ages,ages+mix[:,0]*.5))

def test_split():
    a=synthetic()
    g,t,c,s=lab.split(a)
    assert len(np.unique(g))==70
    assert len(np.unique(np.r_[t,c,s]))==len(a)
    assert not set(g[t]) & set(g[c])
    assert not (set(g[t]) | set(g[c])) & set(g[s])

def test_radius():
    assert lab.radius(np.arange(1,20)[::-1])==18
    with pytest.raises(ValueError):
        lab.radius([1,2,3])

def test_maxima():
    assert list(lab.blocks(np.array([1,3,4,2]),np.array([1,1,2,2])))==[3,4]

def test_age_isolation():
    a=synthetic()
    old=a.copy()
    a[0,7]=90
    assert np.array_equal(lab.split(a)[0],lab.split(old)[0])
    assert np.array_equal(a[:,:7],old[:,:7])
    assert np.array_equal(a[1:],old[1:])

def test_pipeline():
    d=lab.train(synthetic())
    assert len(d['rows'])==28
    assert all(overlap==0 for model in d['report']['cv'].values() for _,overlap in model['folds'])
    for r in d['rows']:
        curve=next(m['curve'] for m in d['mixes'] if m['id']==r[0])
        assert dict(curve)[r[8]]==pytest.approx(r[10])

def test_snapshot():
    a=lab.load()
    assert a.shape==(1030,9)
    assert len(np.unique(a[:,:7],axis=0))==428
