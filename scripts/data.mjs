// Runs build_data.py with whichever Python 3 command exists on this machine.
import { spawnSync } from 'node:child_process';

const python = ['python3', 'python', 'py'].find(cmd => {
  const r = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
  return r.status === 0 && /Python 3/.test(r.stdout + r.stderr);
});
if (!python) {
  console.error('Python 3 est introuvable. Installez-le depuis https://www.python.org puis relancez.');
  process.exit(1);
}
process.exit(spawnSync(python, ['scripts/build_data.py'], { stdio: 'inherit' }).status ?? 1);
