import { Redirect } from 'expo-router'

// The Analytics tab is gone: History and Categories (#110) replace it. An old link to it opens History.
export default function AnalyticsRedirect() {
  return <Redirect href='/history' />
}
