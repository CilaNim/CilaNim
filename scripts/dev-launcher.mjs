import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectDir = path.resolve(__dirname, '..');

function isPidAlive(pid) {
  if (!pid || pid <= 4) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

function checkKoiServer(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/`, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        resolve(res.statusCode === 200 && body.includes('pond-canvas'));
      });
    });
    req.on('error', () => resolve(false));
    req.setTimeout(400, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, '0.0.0.0');
  });
}

function openBrowser(url) {
  if (process.env.KOI_NO_BROWSER === '1') return;
  if (process.platform === 'win32') {
    spawn('cmd.exe', ['/c', 'start', '', url], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    }).unref();
  } else {
    const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
    spawn(opener, [url], { detached: true, stdio: 'ignore' }).unref();
  }
}

function probeHttpReady(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/`, (res) => {
      res.resume();
      resolve((res.statusCode || 500) < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(350, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function main() {
  for (let p = 5173; p <= 5185; p++) {
    if (await checkKoiServer(p)) {
      const url = `http://localhost:${p}/`;
      console.log('==================================================');
      console.log('  Koi Pond 3D уже запущен!');
      console.log(`  Локальный адрес: ${url}`);
      console.log('==================================================');
      openBrowser(url);
      setTimeout(() => process.exit(0), 1200);
      return;
    }
  }

  let targetPort = 5173;
  for (let p = 5173; p <= 5185; p++) {
    if (await isPortFree(p)) {
      targetPort = p;
      break;
    }
  }

  const localUrl = `http://localhost:${targetPort}/`;
  console.log('==================================================');
  console.log('  Koi Pond 3D - Запуск 3D-симуляции...');
  console.log(`  Рабочая папка: ${projectDir}`);
  console.log(`  Локальный адрес: ${localUrl}`);
  console.log('==================================================');
  console.log('');
  console.log('  Закройте это окно, чтобы остановить сервер и освободить ресурсы.');
  console.log('');

  const viteEntry = path.join(projectDir, 'node_modules', 'vite', 'bin', 'vite.js');
  const viteChild = spawn(process.execPath, [viteEntry, '--host', '--port', String(targetPort)], {
    cwd: projectDir,
    stdio: 'inherit'
  });

  const parentPid = process.ppid;
  let shuttingDown = false;
  let readyAttempts = 0;

  const readyTimer = setInterval(async () => {
    if (shuttingDown) {
      clearInterval(readyTimer);
      return;
    }
    readyAttempts++;
    if (await probeHttpReady(targetPort)) {
      clearInterval(readyTimer);
      openBrowser(localUrl);
      return;
    }
    if (readyAttempts > 80) {
      clearInterval(readyTimer);
    }
  }, 250);
  readyTimer.unref();

  function terminateTree() {
    if (!viteChild.pid || viteChild.killed) return;
    try {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(viteChild.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true
        });
      } else {
        viteChild.kill('SIGTERM');
      }
    } catch {
      // Child already terminated
    }
  }

  function shutdown(exitCode = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(readyTimer);
    clearInterval(parentWatchTimer);
    terminateTree();
    process.exit(exitCode);
  }

  // Watch parent cmd.exe window PID so closing [X] / tab immediately terminates the server
  const parentWatchTimer = setInterval(() => {
    if (!isPidAlive(parentPid)) {
      shutdown(0);
    }
  }, 350);
  parentWatchTimer.unref();

  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
    try {
      process.on(sig, () => shutdown(0));
    } catch {
      // Signal unsupported on current platform
    }
  }
  process.on('exit', terminateTree);

  viteChild.on('exit', (code) => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(readyTimer);
    clearInterval(parentWatchTimer);
    process.exit(typeof code === 'number' ? code : 0);
  });

  viteChild.on('error', (err) => {
    console.error('Ошибка запуска Vite:', err.message);
    shutdown(1);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});