import { User, LogOut } from 'lucide-react'
import { APP_USER } from '../config.js'
import { Card } from '../components/ui.jsx'
import { Avatar } from '../components/Layout.jsx'
import { useAuth, profileOf } from '../auth.jsx'
import { dmy } from '../utils/format.js'

const isoDay = (ts) => (ts ? new Date(ts).toISOString().slice(0, 10) : '')

export default function Account() {
  const { user, signOut } = useAuth()
  const p = profileOf(user)
  return (
    <div className="page">
      <Card
        title="Account Details"
        icon={User}
        subtitle="Signed in with Google. Profile name and photo come from your Google account."
        actions={<button className="btn btn-light" onClick={signOut}><LogOut size={16} /> Sign Out</button>}
      >
        <div className="account">
          <Avatar user={user} big />
          <dl>
            <dt>Name</dt><dd>{p.name}</dd>
            <dt>Email</dt><dd>{p.email}</dd>
            <dt>Role</dt><dd>{APP_USER.role}</dd>
            <dt>Business</dt><dd>{APP_USER.businessName}</dd>
            <dt>Member since</dt><dd>{dmy(isoDay(user?.metadata?.creationTime))}</dd>
            <dt>Last sign-in</dt><dd>{dmy(isoDay(user?.metadata?.lastSignInTime))}</dd>
            <dt>Currency</dt><dd>INR (₹)</dd>
            <dt>Financial Year</dt><dd>April – March</dd>
            <dt>Timezone</dt><dd>Asia/Kolkata</dd>
          </dl>
        </div>
      </Card>
    </div>
  )
}
