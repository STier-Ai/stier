import {Route, Router} from '@solidjs/router'
import {lazy} from 'solid-js'
import './app.css'

const Home = lazy(() => import('./routes/index'))
const Pricing = lazy(() => import('./routes/pricing'))
const Login = lazy(() => import('./routes/auth/login'))
const Register = lazy(() => import('./routes/auth/register'))
const AuthCallback = lazy(() => import('./routes/auth/callback'))
const Dashboard = lazy(() => import('./routes/dashboard/index'))
const Providers = lazy(() => import('./routes/dashboard/providers'))
const Usage = lazy(() => import('./routes/dashboard/usage'))
const Profile = lazy(() => import('./routes/dashboard/profile'))
const Referrals = lazy(() => import('./routes/dashboard/referrals'))
const Playground = lazy(() => import('./routes/playground'))
const Docs = lazy(() => import('./routes/docs'))
const Status = lazy(() => import('./routes/status'))
const Terms = lazy(() => import('./routes/terms'))
const Privacy = lazy(() => import('./routes/privacy'))
const Security = lazy(() => import('./routes/security'))
const Support = lazy(() => import('./routes/dashboard/support'))
const FreeModels = lazy(() => import('./routes/dashboard/free-models'))
const AdminDashboard = lazy(() => import('./routes/dashboard/admin/index'))
const AdminUsers = lazy(() => import('./routes/dashboard/admin/users'))
const AdminLogs = lazy(() => import('./routes/dashboard/admin/logs'))
const AdminTickets = lazy(() => import('./routes/dashboard/admin/tickets'))
const AdminNewsletter = lazy(
	() => import('./routes/dashboard/admin/newsletter'),
)

export default function App() {
	return (
		<Router>
			<Route path="/" component={Home} />
			<Route path="/pricing" component={Pricing} />
			<Route path="/docs" component={Docs} />
			<Route path="/status" component={Status} />
			<Route path="/terms" component={Terms} />
			<Route path="/privacy" component={Privacy} />
			<Route path="/security" component={Security} />
			<Route path="/auth/login" component={Login} />
			<Route path="/auth/register" component={Register} />
			<Route path="/auth/callback" component={AuthCallback} />
			<Route path="/dashboard" component={Dashboard} />
			<Route path="/dashboard/providers" component={Providers} />
			<Route path="/dashboard/usage" component={Usage} />
			<Route path="/dashboard/profile" component={Profile} />
			<Route path="/dashboard/referrals" component={Referrals} />
			<Route path="/dashboard/support" component={Support} />
			<Route path="/dashboard/free-models" component={FreeModels} />
			<Route path="/dashboard/admin" component={AdminDashboard} />
			<Route path="/dashboard/admin/users" component={AdminUsers} />
			<Route path="/dashboard/admin/logs" component={AdminLogs} />
			<Route path="/dashboard/admin/tickets" component={AdminTickets} />
			<Route path="/dashboard/admin/newsletter" component={AdminNewsletter} />
			<Route path="/playground" component={Playground} />
		</Router>
	)
}
