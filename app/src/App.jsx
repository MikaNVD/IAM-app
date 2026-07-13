import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import UsersList from './pages/users/UsersList';
import UserForm  from './pages/users/UserForm';
import GroupsList from './pages/groups/GroupsList';
import GroupForm  from './pages/groups/GroupForm';

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <div className="app-logo">IAM Console</div>
        <nav className="app-nav">
          <NavLink to="/users"  className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>Users</NavLink>
          <NavLink to="/groups" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>Groups</NavLink>
        </nav>
      </header>
      <main className="app-content">
        <Routes>
          <Route path="/"                  element={<Navigate to="/users" replace />} />
          <Route path="/users"             element={<UsersList />} />
          <Route path="/users/create"      element={<UserForm  mode="create" />} />
          <Route path="/users/:id/edit"    element={<UserForm  mode="edit"   />} />
          <Route path="/groups"            element={<GroupsList />} />
          <Route path="/groups/create"     element={<GroupForm mode="create" />} />
          <Route path="/groups/:id/edit"   element={<GroupForm mode="edit"   />} />
        </Routes>
      </main>
    </div>
  );
}