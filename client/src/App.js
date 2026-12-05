import Signup from './pages/signup';
import Login from './pages/login';
import Home from './pages/home';
import Dashboard from './pages/dashboard';
import Reports from './pages/reports';
import {BrowserRouter,Routes,Route} from 'react-router-dom';
import './App.css';

function App() {
  return (
    <BrowserRouter>
    <div className="App">
      <Routes>
        <Route path="/" element={<Home/>} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/reports" element={<Reports />} />
      </Routes>
    </div>
    </BrowserRouter>
  );
}

export default App;
