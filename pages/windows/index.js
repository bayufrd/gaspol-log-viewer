import LogWorkspace from '../../components/LogWorkspace';
import { getLogWorkspaceStaticProps } from '../../lib/logWorkspaceProps';

export default function WindowsLogsPage(props) {
  return <LogWorkspace {...props} initialTab="windows" initialWindowsSubTab="client" />;
}

export async function getStaticProps() {
  return getLogWorkspaceStaticProps();
}
