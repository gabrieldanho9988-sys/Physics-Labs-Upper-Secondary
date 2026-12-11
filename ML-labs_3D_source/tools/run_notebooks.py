"""Runs both ML-lab notebooks from top to bottom, saves every output (graphs and 3D figures) in the notebooks,
and exports the results that the 3D summaries show (data/lab1.json and data/lab3.json).

Lab 3 is run with its example data (as if the boxes anvand_exempeldata were ticked); the saved notebook keeps the
boxes unticked, so students still load their own measurements.

    pip install nbformat nbclient ipykernel numpy pandas scipy matplotlib plotly
    python tools/run_notebooks.py          (from the folder ML-labs_3D_source)
    node build.mjs --deploy                (rebuilds the 3D pages with the new numbers)
"""
import copy
import os
import pathlib
import tempfile

import nbformat
from nbclient import NotebookClient

HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE.parent
REPO = SRC.parent
NOTEBOOKS = [
    {
        'path': REPO / 'ML-labb-1_Hur-exakt-ar-pi' / 'ML-labb-1_Hur-exakt-ar-pi.ipynb',
        'subs': [],
        'out': SRC / 'data' / 'lab1.json',
        'export': '''
import json
_exp = dict(d=d.tolist(), C=C.tolist(), namn=list(namn), mitt_k=mitt_k, felsumma=float(felsumma), k_bast=float(k_bast),
            k_exakt=float(k_exakt), avvikelse=float(avvikelse), procent=float(procent), residual=residual.tolist(), s=float(s),
            sk=float(sk), k_avr=float(k_avr), sk_avr=float(sk_avr), klassens_k=klassens_k.tolist(), medel=float(medel),
            spridning=float(spridning), k2=float(k2), m2=float(m2), k_steg=[float(x) for x in k_steg], m_steg=[float(x) for x in m_steg],
            L_test=[float(x) for x in L[::10]], k_test=[float(x) for x in k_test[::10]])
json.dump(_exp, open(r'OUT', 'w'), ensure_ascii=False, indent=1, default=lambda o: o.item())
''',
    },
    {
        'path': REPO / 'ML-labb-3_Tyngdkraft-och-fjaderkraft' / 'ML-labb-3_Tyngdkraft-och-fjaderkraft.ipynb',
        'subs': [('anvand_exempeldata = False', 'anvand_exempeldata = True'),
                 ('anvand_exempeldata_B = False', 'anvand_exempeldata_B = True'),
                 ('anvand_exempeldata_C = False', 'anvand_exempeldata_C = True')],
        'out': SRC / 'data' / 'lab3.json',
        'export': '''
import json
_exp = dict(
  A=dict(t=tA.tolist(), s=sA.tolist(), v=vA.tolist(), t_start=t_start, t_slut=t_slut, urval=urval.tolist(), a=a, v0=v0,
         c2=c2, c1=c1, c0=c0, g_v=g_v, g_s=g_s),
  B=dict(massa=massa_B.tolist(), lage=lage_B.tolist(), g=g, F=F_B.tolist(), dl=dl_B.tolist(), test=test_lista,
         ar_test=ar_test.tolist(), ar_trann=ar_trann.tolist(), k_gissning=k_gissning, L_gissning=L_gissning, k_bast=k_bast,
         L_bast=L_bast, dl_pred=dl_pred.tolist(), testfel_mm=float(np.mean(np.abs(dl_pred - dl_te)) * 1000)),
  C=dict(t=tC.tolist(), s=sC.tolist(), v=vC.tolist(), t_fran=t_fran, medel=medel, t_noll=t_noll.tolist()))
json.dump(_exp, open(r'OUT', 'w'), ensure_ascii=False, indent=1, default=lambda o: o.item())
''',
    },
]


def run(nb_info, workdir):
    nb = nbformat.read(nb_info['path'], as_version=4)
    run_nb = copy.deepcopy(nb)
    for c in run_nb.cells:
        if c.cell_type == 'code':
            for a, b in nb_info['subs']:
                c.source = c.source.replace(a, b)
    run_nb.cells.append(nbformat.v4.new_code_cell(nb_info['export'].replace('OUT', str(nb_info['out']))))
    NotebookClient(run_nb, timeout=900, kernel_name='python3', resources={'metadata': {'path': workdir}}).execute()
    errors = [(i, o.ename, o.evalue) for i, c in enumerate(run_nb.cells) if c.cell_type == 'code'
              for o in c.outputs if o.output_type == 'error']
    if errors:
        raise SystemExit(f"errors in {nb_info['path'].name}: {errors}")
    n = 0
    for c, r in zip(nb.cells, run_nb.cells[:-1]):
        if c.cell_type == 'code':
            n += 1
            c.outputs = r.outputs
            c.execution_count = n
            for o in c.outputs:
                if 'execution_count' in o:
                    o['execution_count'] = n
    nbformat.validate(nb)
    nbformat.write(nb, nb_info['path'])
    print(f"{nb_info['path'].name}: {n} code cells run, results in {nb_info['out'].relative_to(REPO)}")


def main():
    # outputs as Colab shows them: each 3D figure loads plotly.js itself
    os.environ['PLOTLY_RENDERER'] = 'colab'
    with tempfile.TemporaryDirectory() as tmp:
        # a stand-in for google.colab, so that the notebooks print exactly what they print in Colab
        pkg = pathlib.Path(tmp, 'google', 'colab')
        pkg.mkdir(parents=True)
        (pkg.parent / '__init__.py').write_text('')
        (pkg / '__init__.py').write_text('from . import files\n')
        (pkg / 'files.py').write_text('def upload():\n    raise RuntimeError("no upload outside Colab")\n')
        for info in NOTEBOOKS:
            run(info, tmp)


if __name__ == '__main__':
    main()
