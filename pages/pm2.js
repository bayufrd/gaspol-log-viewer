import LogWorkspace from '../components/LogWorkspace';
import { getLogWorkspaceStaticProps } from '../lib/logWorkspaceProps';

export default function Pm2LogsPage(props) {
  return <LogWorkspace {...props} initialTab="pm2" />;
}

export async function getStaticProps() {
  return getLogWorkspaceStaticProps();
}
