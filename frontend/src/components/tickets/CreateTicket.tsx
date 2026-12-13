import type { TicketPriority } from "../../types/ticket";
import "./css/createTicket.css";
import { useNavigate } from "react-router-dom";
import { CreateTicketService } from "../../services/TicketService";
import { useNotification } from "../../hooks/useNotification";
import { useState } from "react";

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

    if (validFiles.length > acceptedFiles.length ) {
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

    const data = new FormData(event.currentTarget);
    // Remove the empty file input entry
    data.delete("files");

    // Append all files maintained in React state
    uploadedFiles.forEach((file) => {
      data.append("files", file);
    });

    console.log("Total files:", data.getAll("files").length);
    console.log("FormData entries:");

    for (const [key, value] of data.entries()) {
      if (value instanceof File) {
        console.log(key, {
          name: value.name,
          size: value.size,
          type: value.type,
        });
      } else {
        console.log(key, value);
      }
    }

    for (const file of data.getAll("files")) {
      if (file instanceof File) {
        console.log(file.name, file.size, file.type);
      }
    }
    const title = data.get("title");
    const description = data.get("description");
    const priority = data.get("priority");

    if (
      typeof title !== "string" ||
      typeof description !== "string" ||
      typeof priority !== "string"
    ) {
      console.log("Inside if");
      console.log(typeof priorities);
      console.log(typeof title);
      console.log(typeof description);

      return;
    }

    // const payload: CreateTicket = {
    //   title: title,
    //   description: description,
    //   priority: priority,
    // };
    // console.log(payload);

    try {
      console.log("inside try block");
      await CreateTicketService(data);
      showSuccess("Ticket created successfully");
      navigate("/tickets");
    } catch (error) {
      showError("Failed to create ticket");
      console.log("error: " + error);
    }
  };

  return (
    <div className="background">
      <div className="create-ticket-page">
        <h2>Create Ticket</h2>

        <div className="create-ticket-container">
          <form className="create-ticket-form" onSubmit={handleSubmit}>
            <div className="form-elements">
              <div className="form-group">
                <label htmlFor="title">Ticket Title</label>
                <input
                  id="title"
                  className="title-textbox"
                  name="title"
                  placeholder="Enter ticket title"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  className="description-textbox"
                  name="description"
                  placeholder="Describe your issue..."
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="priority">Priority</label>
                <select className="priority-select" name="priority">
                  <option value="" disabled>
                    Select Priority
                  </option>
                  {priorities.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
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

              <div className="btn-group">
                <button
                  className="cancel-btn"
                  type="button"
                  onClick={() => navigate("/tickets")}
                >
                  Cancel
                </button>
                <button className="submit-btn">Submit</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
