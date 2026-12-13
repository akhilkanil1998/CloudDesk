import "./loadingSpinner.css";

interface SpinnerProps {
  message?: string;
}

export const LoadingSpinner = ({ message }: SpinnerProps) => {
  return (
    <div className="loading-container">
      <div className="spinner"></div>
      {message && <p className="loading-message">{message}</p>}
    </div>
  );
};