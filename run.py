import argparse, subprocess, sys



def main():
    p=argparse.ArgumentParser()
    p.add_argument('step',choices=['setup','data','train','evaluate','build','test','demo','all'])
    step=p.parse_args().step
    if step=="setup":
        subprocess.run([sys.executable,"-m","pip","install","-r","requirements.txt"],check=True)
        return
    from src import lab
    def run(*args):
        subprocess.run([sys.executable,*args],cwd=lab.ROOT,check=True)
    if step in ('all','data'):
        print(lab.load().shape)
    if step in ('all','test'):
        run('-m','pytest','-q')
    if step in ('train','evaluate','build','all'):
        lab.run()
    if step=='demo':
        run('-m','http.server','8044','--bind','127.0.0.1','--directory','dist')

if __name__=='__main__':
    main()
