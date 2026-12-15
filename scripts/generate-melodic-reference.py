#!/usr/bin/env python3
"""Development-only upstream parity oracle. Requires numpy, scipy, librosa, resampy,
mir_eval, pretty_midi, onnxruntime; none are application/runtime dependencies.
Pass a directory containing pinned upstream basic_pitch/{constants,note_creation}.py
and an empty __init__.py. Reads a generated little-endian Float32 mono fixture.
"""
import argparse
import hashlib
import json
import pathlib
import sys

parser = argparse.ArgumentParser()
parser.add_argument('--reference-root', required=True)
parser.add_argument('--pcm', required=True)
parser.add_argument('--output', required=True)
args = parser.parse_args()
root = pathlib.Path(args.reference_root)
for name, checksum in {
    'constants.py': '4dab8b61240dbf3320bc4983b9a215d93254df84caf19adef3859d1390189181',
    'note_creation.py': '83346193f834edfc37aeadbed91a4092b574727dd2b4535e03e5ad89d2e89506',
}.items():
    assert hashlib.sha256((root / 'basic_pitch' / name).read_bytes()).hexdigest() == checksum
model_path = pathlib.Path('public/models/melodic/nmp.onnx')
assert hashlib.sha256(model_path.read_bytes()).hexdigest() == '2c3c1d144bfa61ad236e92e169c13535c880469a12a047d4e73451f2c059a0ec'
sys.path.insert(0, str(root))
import numpy as np
import onnxruntime as ort
from basic_pitch.note_creation import output_to_notes_polyphonic, model_frames_to_time

pcm = np.fromfile(args.pcm, dtype='<f4')
session_options = ort.SessionOptions()
session_options.enable_mem_pattern = False
session_options.enable_cpu_mem_arena = False
session_options.intra_op_num_threads = 1
session = ort.InferenceSession(str(model_path), sess_options=session_options, providers=['CPUExecutionProvider'])
session.disable_fallback()
pcm = np.concatenate([np.zeros(3840, dtype=np.float32), pcm])
outputs = {'note': [], 'onset': [], 'contour': []}
for start in range(0, len(pcm), 36164):
    samples = pcm[start:start + 43844]
    window = np.pad(samples, (0, 43844 - len(samples))).reshape(1, 43844, 1)
    values = session.run(['StatefulPartitionedCall:1', 'StatefulPartitionedCall:2', 'StatefulPartitionedCall:0'], {'serving_default_input_2:0': window})
    for name, value in zip(outputs, values):
        outputs[name].extend(value[0, 15:-15])
count = int((len(pcm) - 3840) / 36164 * 142)
outputs = {name: np.array(value)[:count] for name, value in outputs.items()}
times = model_frames_to_time(count + 1)
notes = output_to_notes_polyphonic(outputs['note'].copy(), outputs['onset'].copy(), .5, .25, 5, False, None, None, True, 11)
result = [{'midi': int(p), 'startSec': float(times[a]), 'endSec': float(times[b]), 'strength': float(amp)} for a, b, p, amp in notes]
result.sort(key=lambda n: (n['startSec'], n['endSec'], n['midi']))
payload = {'source': 'Spotify Basic Pitch Python CPU ONNX + upstream output_to_notes_polyphonic and model_frames_to_time', 'commit': 'fa5997af0a8210982619003269994a1be25eddf3', 'fixture': 'synthetic.ts melodicSyntheticPcm (4 seconds, 22050 Hz)', 'config': {'onsetThreshold': .5, 'frameThreshold': .25, 'minimumFrames': 5, 'inferOnsets': False, 'energyTolerance': 11, 'melodia': True}, 'notes': result}
pathlib.Path(args.output).write_text(json.dumps(payload, indent=2) + '\n')
print(json.dumps({'notes': len(result), 'output': args.output}))
