export type UploadResponse = {
  job_id: string;
};

export type JobStatus = {
  status: "pending" | "processing" | "done" | "error";
};
