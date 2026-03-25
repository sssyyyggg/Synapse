export const getUserIdFromToken = (token: string | null): number | null => {
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      window.atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    
    // The subject ('sub') contains the userId from backend
    if (payload.sub) {
      return parseInt(payload.sub, 10);
    }
    return null;
  } catch (error) {
    console.error('Failed to parse JWT token', error);
    return null;
  }
};
