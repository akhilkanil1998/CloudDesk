import type { TicketPriority } from "../../types/ticket";
import "./css/createTicket.css";
import { useNavigate } from "react-router-dom";
import { CreateTicketService } from "../../services/TicketService";
import { useNotification } from "../../hooks/useNotification";
import { useState } from "react";
import { LoadingSpinner } from "../common/loadingSpinner/LoadingSpinner";

export const CreateTicketForm = () => {
  const priorities: TicketPriority[] = ["Low", "High", "Urgent"];
  const navigate = useNavigate();
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
  const MAX_FILES = 5;

  const ALLOWED_FILE_TYPES = [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ];
  const { showSuccess, showError, showWarning } = useNotification();

  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);

  const [isLoading, setIsLoading] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);

    const validFiles = selectedFiles.filter(
      (file) =>
        file.size <= MAX_FILE_SIZE && ALLOWED_FILE_TYPES.includes(file.type),
    );

    const inValidFiles = selectedFiles.filter(
      (file) =>
        file.size > MAX_FILE_SIZE || !ALLOWED_FILE_TYPES.includes(file.type),
    );

    if (inValidFiles.length > 0) {
      showError("Some files have an invalid type\nor exceed 5 MB.");
    }

    const remainingSpace = MAX_FILES - uploadedFiles.length;
    const acceptedFiles = validFiles.slice(0, Math.max(0, remainingSpace));

    if (validFiles.length > acceptedFiles.length) {
      showWarning("Maximum 5 files allowed.");
    }

    setUploadedFiles((previousFiles) => {
      return [...previousFiles, ...acceptedFiles];
    });

    event.target.value = "";
  };

  const handleRemoveFile = (index: number) => {
    setUploadedFiles((previousFiles) =>
      previousFiles.filter((_, i) => i !== index),
    );
  };
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    console.log("inside handleSubmit");
    // Prevent browser from reloading the page.
    event.preventDefault();
    if (isLoading) return;

    const data = new FormData(event.currentTarget);
    if (!validateForm(data)) {
      return;
    }

    setIsLoading(true);
    // Remove the empty file input entry
    data.delete("files");

    // Append all files maintained in React state
    uploadedFiles.forEach((file) => {
      data.append("files", file);
    });

    console.log("Loading started");

    try {
      await CreateTicketService(data);

      showSuccess("Ticket created successfully");
      navigate("/tickets");
    } catch (error) {
      showError("Failed to create ticket");
      console.error("Ticket creation error:", error);
    } finally {
      console.log("Loading finished");
      setIsLoading(false);
    }
  };

  const [errors, setErrors] = useState({
    title: "",
    description: "",
    priority: "",
  });

  const validateForm = (formData: FormData) => {
    const newErrors = {
      title: "",
      description: "",
      priority: "",
    };

    const title = String(formData.get("title") ?? "");
    const description = String(formData.get("description") ?? "");
    const priority = String(formData.get("priority") ?? "");

    if (title.trim().length === 0) {
      newErrors.title = "Title is required";
    } else if (title.trim().length < 5) {
      newErrors.title = "Title must contain at least 5 characters";
    } else if (title.trim().length > 100) {
      newErrors.title = "Title cannot exceed 100 characters";
    }

    if (description.trim().length === 0) {
      newErrors.description = "Description is required";
    } else if (description.trim().length < 5) {
      newErrors.description = "Description must contain at least 5 characters";
    } else if (description.trim().length > 100) {
      newErrors.description = "Description cannot exceed 100 characters";
    }

    // priority
    if (!priority) {
      newErrors.priority = "Please select a priority";
    }
    setErrors(newErrors);

    return !Object.values(newErrors).some((errors) => errors !== "");
  };

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const name = event.target.name;

    setErrors((previousErrors) => ({
      ...previousErrors,
      [name]: "",
    }));
  };

  return (
    <div className="background">
      <div className="create-ticket-page">
        <h2>Create Ticket</h2>

        <div className="create-ticket-container">
          <form
            className="create-ticket-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="form-elements">
              <div className="form-group">
                <label htmlFor="title">Ticket Title</label>
                <input
                  id="title"
                  className={`title-textbox ${errors.title ? "input-error" : ""}`}
                  name="title"
                  placeholder="Enter ticket title"
                  onChange={handleChange}
                />
                {errors.title && (
                  <span className="error-message">{errors.title}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  className={`description-textbox ${errors.description ? "input-error" : ""}`}
                  name="description"
                  placeholder="Describe your issue..."
                  onChange={handleChange}
                />
                {errors.description && (
                  <span className="error-message">{errors.description}</span>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="priority">Priority</label>
                <select
                  className={`priority-select ${errors.priority ? "input-error" : ""}`}
                  name="priority"
                  defaultValue=""
                  onChange={() =>
                    setErrors((previousErrors) => ({
                      ...previousErrors,
                      priority: "",
                    }))
                  }
                >
                  <option value="" disabled>
                    Select Priority
                  </option>
                  {priorities.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
                {errors.priority && (
                  <span className="error-message">{errors.priority}</span>
                )}
              </div>

              <div className="form-group">
                <label>Upload attachments</label>

                <input
                  type="file"
                  name="files"
                  multiple
                  className="file-upload-btn"
                  onChange={handleFileChange}
                />
                <label className="file-size-label">
                  Maximum file size: 5 MB per file · Maximum 5 attachments
                </label>

                {uploadedFiles.length > 0 && (
                  <div className="uploaded-files-container">
                    <label>Selected files ({uploadedFiles.length})</label>

                    <ul className="uploaded-files-list">
                      {uploadedFiles.map((file, index) => (
                        <li key={`${file.name}-${index}`}>
                          <div className="file-details">
                            <strong>{file.name}</strong>
                            <span>{(file.size / 1024).toFixed(1)} KB</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveFile(index)}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              {/* Spinner */}
              {isLoading && <LoadingSpinner message="Creating ticket..." />}

              <div className="btn-group">
                <button
                  className="cancel-btn"
                  type="button"
                  disabled={isLoading}
                  onClick={() => navigate("/tickets")}
                >
                  Cancel
                </button>
                <button
                  className="submit-btn"
                  type="submit"
                  disabled={isLoading}
                >
                  {isLoading ? "Submitting..." : "Submit"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
