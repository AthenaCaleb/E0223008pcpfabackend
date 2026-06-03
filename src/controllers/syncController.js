import axios from "axios";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Project from "../models/Project.js";
import Issue from "../models/Issue.js";
import Comment from "../models/Comment.js";
import ActivityLog from "../models/ActivityLog.js";

// Q4 - Sync API
export const syncDataset = async (req, res) => {
  try {
    const BASE_URL = process.env.BASE_URL;

    // 1. Fetch credentials / token
    const tokenResponse = await axios.post(`${BASE_URL}/public/token`, {
      studentId: "E0223008",
      set: "setB",
      password: "380507"
    });

    const { token, dataUrl } = tokenResponse.data;

    // 2. Fetch raw dataset
    const datasetResponse = await axios.get(`${BASE_URL}${dataUrl}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const payload = datasetResponse.data.data;
    if (!payload) {
      return res.status(500).json({
        success: false,
        message: "Failed to retrieve data payload from external API"
      });
    }

    const { users = [], projects = [], issues = [], comments = [], activities_log = [] } = payload;

    // Cache existing users to prevent duplicates and map userId -> _id
    const existingUsers = await User.find({});
    const userMap = new Map();
    existingUsers.forEach(u => userMap.set(u.userId, u._id));

    // Default password for synced users
    const defaultPasswordHash = await bcrypt.hash("password123", 10);

    // Sync Users
    for (const u of users) {
      if (!u.userId || !u.email) continue;
      
      const trimmedUserId = String(u.userId).trim();
      const trimmedEmail = String(u.email).trim().toLowerCase();
      const trimmedName = String(u.name || "").trim();
      const trimmedRole = String(u.role || "developer").trim().toLowerCase();
      const trimmedDept = String(u.department || "").trim();
      const trimmedStatus = String(u.status || "active").trim().toLowerCase();

      if (userMap.has(trimmedUserId)) continue;

      // Also prevent duplicate email insertions
      const emailExists = await User.findOne({ email: trimmedEmail });
      if (emailExists) {
        userMap.set(trimmedUserId, emailExists._id);
        continue;
      }

      const newUser = new User({
        userId: trimmedUserId,
        name: trimmedName,
        email: trimmedEmail,
        password: defaultPasswordHash,
        role: trimmedRole,
        department: trimmedDept,
        status: trimmedStatus
      });

      const savedUser = await newUser.save();
      userMap.set(trimmedUserId, savedUser._id);
    }

    // Sync Projects
    const existingProjects = await Project.find({});
    const projectMap = new Map();
    existingProjects.forEach(p => projectMap.set(p.projectId, p._id));

    for (const p of projects) {
      if (!p.projectId || !p.title) continue;

      const trimmedProjectId = String(p.projectId).trim();
      const trimmedTitle = String(p.title).trim();
      const trimmedDesc = String(p.description || "").trim();
      const trimmedStatus = String(p.status || "active").trim().toLowerCase();
      const category = String(p.category || "").trim();
      const startDate = p.startDate ? new Date(p.startDate) : null;

      if (projectMap.has(trimmedProjectId)) continue;

      // Map owner & members from userMap
      const ownerObjectId = p.owner ? userMap.get(String(p.owner).trim()) : null;
      const memberObjectIds = Array.isArray(p.members)
        ? p.members.map(mId => userMap.get(String(mId).trim())).filter(Boolean)
        : [];

      const newProject = new Project({
        projectId: trimmedProjectId,
        title: trimmedTitle,
        description: trimmedDesc,
        category,
        owner: ownerObjectId,
        members: memberObjectIds,
        status: trimmedStatus,
        startDate
      });

      const savedProject = await newProject.save();
      projectMap.set(trimmedProjectId, savedProject._id);
    }

    // Sync Issues (Calculate Stats)
    let totalFetched = issues.length;
    let inserted = 0;
    let duplicates = 0;
    let rejected = 0;

    const existingIssues = await Issue.find({});
    const issueMap = new Map();
    existingIssues.forEach(iss => issueMap.set(iss.issueId, iss._id));

    const processedIssueIds = new Set();

    for (const iss of issues) {
      if (!iss.issueId) {
        rejected++;
        continue;
      }

      const trimmedIssueId = String(iss.issueId).trim();

      // Check duplicates
      if (issueMap.has(trimmedIssueId) || processedIssueIds.has(trimmedIssueId)) {
        duplicates++;
        continue;
      }

      // Sanitization
      const trimmedTitle = String(iss.title || "").trim();
      const trimmedDesc = String(iss.description || "").trim();
      const trimmedPriority = String(iss.priority || "").trim().toLowerCase();
      const trimmedSeverity = String(iss.severity || "").trim().toLowerCase();
      const trimmedStatus = String(iss.status || "open").trim().toLowerCase();
      const dueDate = iss.dueDate ? new Date(iss.dueDate) : null;

      // Validation
      const validPriorities = ["low", "medium", "high", "critical"];
      const validStatuses = ["open", "in-progress", "testing", "resolved", "closed"];

      if (!validPriorities.includes(trimmedPriority)) {
        rejected++;
        continue;
      }

      if (!validStatuses.includes(trimmedStatus)) {
        rejected++;
        continue;
      }

      if (iss.dueDate && isNaN(dueDate.getTime())) {
        rejected++;
        continue;
      }

      // Check project reference
      const projIdStr = iss.projectId ? String(iss.projectId).trim() : "";
      const projectObjectId = projectMap.get(projIdStr);
      if (!projectObjectId) {
        rejected++;
        continue;
      }

      // Check assigned user reference (if assigned)
      let assignedToObjectId = null;
      if (iss.assignedTo) {
        const assignedToStr = String(iss.assignedTo).trim();
        assignedToObjectId = userMap.get(assignedToStr);
        if (!assignedToObjectId) {
          rejected++;
          continue;
        }
      }

      // Check reported user reference (if reported)
      let reportedByObjectId = null;
      if (iss.reportedBy) {
        const reportedByStr = String(iss.reportedBy).trim();
        reportedByObjectId = userMap.get(reportedByStr);
        if (!reportedByObjectId) {
          rejected++;
          continue;
        }
      }

      // Persist issue
      const newIssue = new Issue({
        issueId: trimmedIssueId,
        title: trimmedTitle,
        description: trimmedDesc,
        priority: trimmedPriority,
        severity: trimmedSeverity,
        status: trimmedStatus,
        dueDate,
        project: projectObjectId,
        assignedTo: assignedToObjectId,
        reportedBy: reportedByObjectId
      });

      const savedIssue = await newIssue.save();
      issueMap.set(trimmedIssueId, savedIssue._id);
      processedIssueIds.add(trimmedIssueId);
      inserted++;
    }

    // Sync Comments
    const existingComments = await Comment.find({});
    const commentMap = new Set(existingComments.map(c => c.commentId));

    for (const c of comments) {
      if (!c.commentId || !c.message) continue;

      const trimmedCommentId = String(c.commentId).trim();
      const trimmedMsg = String(c.message).trim();
      const createdAt = c.createdAt ? new Date(c.createdAt) : new Date();

      if (commentMap.has(trimmedCommentId)) continue;

      const issueObjectId = c.issueId ? issueMap.get(String(c.issueId).trim()) : null;
      const userObjectId = c.userId ? userMap.get(String(c.userId).trim()) : null;

      if (!issueObjectId || !userObjectId) continue;

      const newComment = new Comment({
        commentId: trimmedCommentId,
        message: trimmedMsg,
        issue: issueObjectId,
        user: userObjectId,
        createdAt
      });

      await newComment.save();
      commentMap.add(trimmedCommentId);
    }

    // Sync Activity Logs
    const existingLogs = await ActivityLog.find({});
    const logMap = new Set(existingLogs.map(l => l.logId).filter(Boolean));

    for (const log of activities_log) {
      if (!log.logId && !log.action) continue;

      const trimmedLogId = log.logId ? String(log.logId).trim() : null;
      const trimmedAction = String(log.action || "").trim().toLowerCase();
      const trimmedPrevStatus = log.previousStatus ? String(log.previousStatus).trim().toLowerCase() : null;
      const trimmedNewStatus = log.newStatus ? String(log.newStatus).trim().toLowerCase() : null;
      const timestamp = log.timestamp ? new Date(log.timestamp) : new Date();

      if (trimmedLogId && logMap.has(trimmedLogId)) continue;

      const issueObjectId = log.issueId ? issueMap.get(String(log.issueId).trim()) : null;
      const userObjectId = log.userId ? userMap.get(String(log.userId).trim()) : null;

      if (!issueObjectId) continue;

      const newLog = new ActivityLog({
        logId: trimmedLogId,
        issue: issueObjectId,
        user: userObjectId,
        action: trimmedAction,
        previousStatus: trimmedPrevStatus,
        newStatus: trimmedNewStatus,
        timestamp
      });

      await newLog.save();
      if (trimmedLogId) logMap.add(trimmedLogId);
    }

    return res.status(200).json({
      success: true,
      totalFetched,
      inserted,
      duplicates,
      rejected
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Q5 - Health API
export const getHealth = async (req, res) => {
  try {
    const documentCount = await Issue.countDocuments({});

    return res.status(200).json({
      success: true,
      database: "connected",
      documentCount
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
