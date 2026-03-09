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
const AdminDashboard = lazy(() => import('./routes/dashboard/admin/index'))
const AdminUsers = lazy(() => import('./routes/dashboard/admin/users'))
const AdminLogs = lazy(() => import('./routes/dashboard/admin/logs'))

export default function App() {
	return (
		<Router>
			<Route path="/" component={Home} />
			<Route path="/pricing" component={Pricing} />
			<Route path="/docs" component={Docs} />
			<Route path="/auth/login" component={Login} />
			<Route path="/auth/register" component={Register} />
			<Route path="/auth/callback" component={AuthCallback} />
			<Route path="/dashboard" component={Dashboard} />
			<Route path="/dashboard/providers" component={Providers} />
			<Route path="/dashboard/usage" component={Usage} />
			<Route path="/dashboard/profile" component={Profile} />
			<Route path="/dashboard/referrals" component={Referrals} />
			<Route path="/dashboard/admin" component={AdminDashboard} />
			<Route path="/dashboard/admin/users" component={AdminUsers} />
			<Route path="/dashboard/admin/logs" component={AdminLogs} />
			<Route path="/playground" component={Playground} />
		</Router>
	)
}
