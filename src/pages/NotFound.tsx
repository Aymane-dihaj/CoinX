import { Page } from '@/components/Page'
import { ButtonLink, Lead } from '@/components/race/ui'

export default function NotFound() {
  return (
    <Page title="Page not found">
      <Lead title={<>Off the<br />track</>}><p>There is no page at this address.</p></Lead>
      <ButtonLink to="/dashboard">Go to the dashboard</ButtonLink>
    </Page>
  )
}
