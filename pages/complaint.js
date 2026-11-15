import LogWorkspace from '../components/LogWorkspace';
import { getLogWorkspaceStaticProps } from '../lib/logWorkspaceProps';

export default function ComplaintReportPage(props) {
  return <LogWorkspace {...props} initialTab="complaints" />;
}

export async function getStaticProps() {
  return getLogWorkspaceStaticProps();
}
