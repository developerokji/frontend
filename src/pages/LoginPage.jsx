import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { loginValidationSchema, isProdEnvironment } from '../utils/validation';
import { CustomButton } from '../components/common/CustomButton';
import CustomInput from '../components/common/CustomInput';
import { authAPI } from '../services/api';
import { getFirstAccessibleRoute, syncMyPermissions } from '../utils/auth';

const LoginPage = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: yupResolver(loginValidationSchema),
    defaultValues: {
      email: '',
      password: ''
    }
  });

  const onSubmit = async (data) => {
    setLoading(true);
    setError('');

    try {
      console.log('Login data:', data);
      
      // Call login API
      const response = await authAPI.login({
        email: data.email,
        password: data.password,
        role: 'admin'
      });

      if (response.success) {
        // Set auth token & refresh token
        localStorage.setItem('authToken', response.data.token);
        if (response.data.refreshToken) {
          localStorage.setItem('refreshToken', response.data.refreshToken);
        }

        // Save user data
        localStorage.setItem('userData', JSON.stringify(response.data.user));

        const initialPerms =
          response.data.user?.role === 'super_admin'
            ? ['*']
            : Array.isArray(response.data.user?.permissions)
              ? response.data.user.permissions
              : [];
        localStorage.setItem('userPermissions', JSON.stringify(initialPerms));

        // Save user preferences
        localStorage.setItem(
          'userPreferences',
          JSON.stringify({
            email: response.data.user.email,
            name: response.data.user.name,
            role: response.data.user.role || data.role,
          })
        );

        await syncMyPermissions();
        navigate(getFirstAccessibleRoute());
      } else {
        setError(response.message || 'Login failed. Please try again.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 w-100 d-flex align-items-center justify-content-center bg-light py-4">
      <div className="w-100 px-3" style={{ maxWidth: '420px' }}>
        <div className="card shadow-lg border-0">
          <div className="card-body p-4">
            <div className="text-center mb-4">
              <h2 className="fw-bold text-primary mb-2">OKJI</h2>
              <p className="text-muted">Sign in to your account</p>
            </div>

            {error && (
              <div className="alert alert-danger" role="alert">
                <i className="bi bi-exclamation-triangle me-2"></i>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)}>
              <CustomInput
                label="Email Address"
                type="email"
                id="email"
                name="email"
                placeholder="Enter your email"
                register={register}
                error={errors.email?.message}
                autoComplete="email"
                autoFocus
                icon="bi-envelope"
                helperText="We'll never share your email with anyone else"
                required
              />

              <CustomInput
                label="Password"
                type="password"
                id="password"
                name="password"
                placeholder="Enter your password"
                register={register}
                error={errors.password?.message}
                autoComplete="current-password"
                icon="bi-lock"
                helperText={
                  isProdEnvironment()
                    ? 'Your password must be 8-20 characters long'
                    : 'Enter your account password'
                }
                required
              />

              <div className="form-check mb-3">
                <input
                  type="checkbox"
                  className="form-check-input"
                  id="remember"
                />
                <label className="form-check-label" htmlFor="remember">
                  Remember me
                </label>
              </div>

              <CustomButton
                type="submit"
                variant="primary"
                fullWidth
                loading={loading || isSubmitting}
                icon="bi-box-arrow-in-right"
              >
                {loading || isSubmitting ? 'Signing in...' : 'Sign In'}
              </CustomButton>
            </form>

        
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
