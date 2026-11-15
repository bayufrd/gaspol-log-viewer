import LogWorkspace from '../../components/LogWorkspace';
import { getLogWorkspaceStaticProps } from '../../lib/logWorkspaceProps';

export default function ApiDocsPage(props) {
  return <LogWorkspace {...props} initialTab="docs" />;
}

export async function getStaticProps() {
  return getLogWorkspaceStaticProps();
}
