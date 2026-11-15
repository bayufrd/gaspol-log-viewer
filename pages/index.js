import LogWorkspace from '../components/LogWorkspace';
import { getLogWorkspaceStaticProps } from '../lib/logWorkspaceProps';

export default function HomePage(props) {
  return <LogWorkspace {...props} initialTab="api" />;
}

export async function getStaticProps() {
  return getLogWorkspaceStaticProps();
}
