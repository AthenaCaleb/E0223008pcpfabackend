import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import authorize from "../middleware/roleMiddleware.js";

// Controllers
import { register, login, getMe } from "../controllers/authController.js";
import { syncDataset, getHealth } from "../controllers/syncController.js";
import {
  getUsers,
  getUserById,
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
  createIssue,
  getIssues,
  getIssueById,
  updateIssue,
  deleteIssue,
  createComment,
  getComments,
  getCommentById,
  deleteComment,
  assignIssue,
  updateIssueStatus
} from "../controllers/crudControllers.js";

import {
  getIssueAnalytics,
  getProjectAnalytics,
  getDeveloperAnalytics
} from "../controllers/analyticsController.js";

const router = express.Router();

// ==========================================
// Authentication Routes
// ==========================================
router.post("/auth/register", register);
router.post("/auth/login", login);
router.get("/auth/me", authMiddleware, getMe);

// ==========================================
// Sync & Health Routes
// ==========================================
router.post("/sync", syncDataset);
router.get("/health", getHealth);

// ==========================================
// User Routes
// ==========================================
router.get("/users", authMiddleware, getUsers);
router.get("/users/:id", authMiddleware, getUserById);

// ==========================================
// Project Routes
// ==========================================
router.post("/projects", authMiddleware, createProject);
router.get("/projects", authMiddleware, getProjects);
router.get("/projects/:id", authMiddleware, getProjectById);
router.patch("/projects/:id", authMiddleware, updateProject);
router.delete("/projects/:id", authMiddleware, deleteProject);

// ==========================================
// Issue Routes
// ==========================================
router.post("/issues", authMiddleware, createIssue);
router.get("/issues", authMiddleware, getIssues);
router.get("/issues/:id", authMiddleware, getIssueById);
router.patch("/issues/:id", authMiddleware, updateIssue);
router.delete("/issues/:id", authMiddleware, deleteIssue);

// ==========================================
// Issue Workflow Routes
// ==========================================
router.patch("/issues/:id/assign", authMiddleware, assignIssue);
router.patch("/issues/:id/status", authMiddleware, updateIssueStatus);

// ==========================================
// Comment Routes
// ==========================================
router.post("/comments", authMiddleware, createComment);
router.get("/comments", authMiddleware, getComments);
router.get("/comments/:id", authMiddleware, getCommentById);
router.delete("/comments/:id", authMiddleware, deleteComment);

// ==========================================
// Analytics Routes (Only Admin / Manager Can Access)
// ==========================================
router.get("/analytics/issues", authMiddleware, authorize("admin", "manager"), getIssueAnalytics);
router.get("/analytics/projects", authMiddleware, authorize("admin", "manager"), getProjectAnalytics);
router.get("/analytics/developers", authMiddleware, authorize("admin", "manager"), getDeveloperAnalytics);

export default router;
