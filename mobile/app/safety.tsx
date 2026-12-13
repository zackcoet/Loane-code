/**
 * Safety moved into Help & Safety (help.tsx), as its first tab. This
 * route stays so an old link or notification still lands somewhere.
 */
import { Redirect } from 'expo-router';

export default function Safety() {
  return <Redirect href={{ pathname: '/help', params: { tab: 'safety' } }} />;
}
