import LogWorkspace from '../../components/LogWorkspace';
import { getLogWorkspaceStaticProps } from '../../lib/logWorkspaceProps';

export default function WindowsUpdateLogsPage(props) {
  return <LogWorkspace {...props} initialTab="windows" initialWindowsSubTab="update" />;
}

export async function getStaticProps() {
  return getLogWorkspaceStaticProps();
}
