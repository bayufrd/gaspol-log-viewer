import fs from 'fs';
import path from 'path';

export async function getLogWorkspaceStaticProps() {
  const logsDirectory = path.join(process.cwd(), 'logs-gaspol-api', 'logs');
  const pm2LogsDirectory = path.join(process.cwd(), 'logs-gaspol-api', 'pm2logs');
  const windowsLogsDirectory = path.join(process.cwd(), 'logs-gaspol-api', 'windowsLogs');

  if (!fs.existsSync(logsDirectory)) {
    fs.mkdirSync(logsDirectory, { recursive: true });
  }
  if (!fs.existsSync(pm2LogsDirectory)) {
    fs.mkdirSync(pm2LogsDirectory, { recursive: true });
  }
  if (!fs.existsSync(windowsLogsDirectory)) {
    fs.mkdirSync(windowsLogsDirectory, { recursive: true });
  }

  try {
    const logFiles = fs.readdirSync(logsDirectory);
    const pm2LogFiles = fs.readdirSync(pm2LogsDirectory);
    const windowsLogFiles = fs.readdirSync(windowsLogsDirectory);

    const windowsLogs = windowsLogFiles.length > 0
      ? await fs.promises.readFile(path.join(windowsLogsDirectory, windowsLogFiles[0]), 'utf-8')
      : '{}';

    return {
      props: {
        logFiles,
        pm2Logs: pm2LogFiles,
        windowsLogs: JSON.parse(windowsLogs).data || [],
      },
      revalidate: 10,
    };
  } catch (error) {
    console.error('Error reading logs folder:', error);
    return {
      props: {
        logFiles: [],
        pm2Logs: [],
        windowsLogs: [],
      },
    };
  }
}
