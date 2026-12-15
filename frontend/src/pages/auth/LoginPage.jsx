import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lock, Mail, Eye, EyeOff, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      toast.error('Please enter both email and password');
      return;
    }

    try {
      setLoading(true);
      const res = await login(formData);
      toast.success(`Welcome back, ${res.user?.name || 'student'}!`);
      if (res.user?.isProfileSetup === false) {
        navigate('/profile-setup');
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      const msg =
        err.response?.status === 429
          ? 'Too many attempts from this network. Wait a few minutes, then try again.'
          : err.response?.data?.message || 'Failed to sign in. Please check your credentials.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 bg-bg overflow-hidden">
      {/* Blurred glow background blobs */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-96 h-96 bg-accent/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md bg-surface border border-border rounded-2xl p-8 shadow-2xl backdrop-blur-sm z-10">
        {/* Logo & Tagline */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-primary-soft text-primary border border-primary/30 mb-4 shadow-sm">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-bold font-display tracking-tight text-text">
            Lock<span className="text-primary">In</span>
          </h1>
          <p className="text-sm text-text-secondary mt-1.5 font-medium">
            Study together. Stay locked in.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            name="email"
            placeholder="alice@university.edu"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
            required
          />

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-text">Password</label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-primary hover:text-primary-hover transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
                className="w-full rounded-xl border border-border bg-input px-3.5 py-2.5 text-sm text-text placeholder-text-muted transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full mt-2 font-semibold shadow-md"
            loading={loading}
          >
            <span>Sign In</span>
            <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        </form>

        {/* Demo credentials hint */}
        <div className="mt-6 p-3 rounded-xl bg-surface-2/60 border border-border text-xs text-text-secondary">
          <p className="font-semibold text-text mb-1">Demo Logins:</p>
          <div className="flex justify-between items-center text-[11px] text-text-muted">
            <span>Admin: <strong className="text-primary">admin@lockin.com</strong></span>
            <span>Pass: <strong>Admin@123</strong></span>
          </div>
          <div className="flex justify-between items-center text-[11px] text-text-muted mt-0.5">
            <span>Student: <strong className="text-accent">alice@university.edu</strong></span>
            <span>Pass: <strong>Student@123</strong></span>
          </div>
        </div>

        {/* Register Footer */}
        <div className="text-center mt-6 text-xs text-text-muted">
          Don't have an account yet?{' '}
          <Link
            to="/register"
            className="font-semibold text-primary hover:text-primary-hover underline"
          >
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
