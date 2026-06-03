import User from "../models/User.js";
import Project from "../models/Project.js";
import Issue from "../models/Issue.js";
import Comment from "../models/Comment.js";
import ActivityLog from "../models/ActivityLog.js";

// ==========================================
// Q6 - User APIs
// ==========================================

export const getUsers = async (req, res) => {
  try {
    const users = await User.find({}).select("-password");
    return res.status(200).json({
      success: true,
      message: "Users retrieved successfully",
      data: users
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    return res.status(200).json({
      success: true,
      message: "User retrieved successfully",
      data: user
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// Q7 - Project APIs & Q13 Filters
// ==========================================

export const createProject = async (req, res) => {
  try {
    // Only Admin / Manager can create
    if (req.user.role !== "admin" && req.user.role !== "manager") {
      return res.status(403).json({ success: false, message: "Only admin/manager can create projects" });
    }

    const { projectId, title, description, category, members, status, startDate } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: "Project title is required" });
    }

    const projId = projectId || `PROJ${Date.now()}`;
    const duplicate = await Project.findOne({ projectId: projId });
    if (duplicate) {
      return res.status(400).json({ success: false, message: "Project ID already exists" });
    }

    // Default owner is the logged in user
    const newProject = new Project({
      projectId: projId,
      title: title.trim(),
      description: description ? description.trim() : "",
      category: category ? category.trim() : "",
      owner: req.user.id,
      members: members || [],
      status: status ? status.trim().toLowerCase() : "active",
      startDate: startDate ? new Date(startDate) : new Date()
    });

    await newProject.save();
    const populated = await Project.findById(newProject._id).populate("owner members", "-password");

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      data: populated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getProjects = async (req, res) => {
  try {
    const { status, owner } = req.query;
    const query = {};

    if (status) {
      query.status = status.trim().toLowerCase();
    }

    // Q13 - filter by owner name
    if (owner) {
      // Find user by name match
      const matchingUsers = await User.find({ name: { $regex: owner.trim(), $options: "i" } });
      const userIds = matchingUsers.map(u => u._id);
      query.owner = { $in: userIds };
    }

    const projects = await Project.find(query).populate("owner members", "-password");
    return res.status(200).json({
      success: true,
      message: "Projects retrieved successfully",
      data: projects
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getProjectById = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id).populate("owner members", "-password");
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    return res.status(200).json({
      success: true,
      message: "Project retrieved successfully",
      data: project
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateProject = async (req, res) => {
  try {
    if (req.user.role !== "admin" && req.user.role !== "manager") {
      return res.status(403).json({ success: false, message: "Only admin/manager can update projects" });
    }

    const { title, description, category, members, status, startDate } = req.body;
    const updateData = {};

    if (title) updateData.title = title.trim();
    if (description !== undefined) updateData.description = description.trim();
    if (category !== undefined) updateData.category = category.trim();
    if (members !== undefined) updateData.members = members;
    if (status) updateData.status = status.trim().toLowerCase();
    if (startDate) updateData.startDate = new Date(startDate);

    const project = await Project.findByIdAndUpdate(req.params.id, updateData, { new: true })
      .populate("owner members", "-password");

    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      data: project
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteProject = async (req, res) => {
  try {
    if (req.user.role !== "admin" && req.user.role !== "manager") {
      return res.status(403).json({ success: false, message: "Only admin/manager can delete projects" });
    }

    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully",
      data: project
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// Q8 - Issue APIs & Q12/Q14 Filters, Search, Pagination
// ==========================================

export const createIssue = async (req, res) => {
  try {
    // Only Admin / Manager / Tester can report bugs/create issues
    if (req.user.role === "developer") {
      return res.status(403).json({ success: false, message: "Developers cannot report issues directly" });
    }

    const { issueId, title, description, priority, severity, status, dueDate, projectId, assignedTo } = req.body;

    if (!title || !projectId) {
      return res.status(400).json({ success: false, message: "Title and project reference are required" });
    }

    // Validate project reference
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(400).json({ success: false, message: "Invalid project reference" });
    }

    // Check duplicate issue title in same project
    const dupTitle = await Issue.findOne({ project: projectId, title: title.trim() });
    if (dupTitle) {
      return res.status(400).json({ success: false, message: "Duplicate issue title not allowed in the same project" });
    }

    const issId = issueId || `ISS${Date.now()}`;
    const duplicateId = await Issue.findOne({ issueId: issId });
    if (duplicateId) {
      return res.status(400).json({ success: false, message: "Issue ID already exists" });
    }

    let assignedToObjId = null;
    if (assignedTo) {
      const user = await User.findById(assignedTo);
      if (!user) {
        return res.status(400).json({ success: false, message: "Assigned user does not exist" });
      }
      assignedToObjId = user._id;
    }

    const newIssue = new Issue({
      issueId: issId,
      title: title.trim(),
      description: description ? description.trim() : "",
      priority: priority ? priority.trim().toLowerCase() : "medium",
      severity: severity ? severity.trim().toLowerCase() : "medium",
      status: status ? status.trim().toLowerCase() : "open",
      dueDate: dueDate ? new Date(dueDate) : null,
      project: projectId,
      assignedTo: assignedToObjId,
      reportedBy: req.user.id
    });

    await newIssue.save();

    // Log Activity
    const newLog = new ActivityLog({
      issue: newIssue._id,
      user: req.user.id,
      action: "created",
      previousStatus: null,
      newStatus: newIssue.status,
      timestamp: new Date()
    });
    await newLog.save();

    const populated = await Issue.findById(newIssue._id)
      .populate("project")
      .populate("assignedTo reportedBy", "-password");

    return res.status(201).json({
      success: true,
      message: "Issue created successfully",
      data: populated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getIssues = async (req, res) => {
  try {
    const { priority, status, severity, page = 1, limit = 10, search } = req.query;
    const query = {};

    if (priority) query.priority = priority.trim().toLowerCase();
    if (status) query.status = status.trim().toLowerCase();
    if (severity) query.severity = severity.trim().toLowerCase();

    if (search) {
      query.$or = [
        { title: { $regex: search.trim(), $options: "i" } },
        { description: { $regex: search.trim(), $options: "i" } }
      ];
    }

    // Pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const issues = await Issue.find(query)
      .populate("project")
      .populate("assignedTo reportedBy", "-password")
      .skip(skip)
      .limit(limitNum);

    const total = await Issue.countDocuments(query);

    return res.status(200).json({
      success: true,
      message: "Issues retrieved successfully",
      data: issues,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getIssueById = async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id)
      .populate("project")
      .populate("assignedTo reportedBy", "-password");
    if (!issue) {
      return res.status(404).json({ success: false, message: "Issue not found" });
    }
    return res.status(200).json({
      success: true,
      message: "Issue retrieved successfully",
      data: issue
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateIssue = async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: "Issue not found" });
    }

    // Role-based auth guards for issue updates
    // - Developers can update only assigned issues
    if (req.user.role === "developer") {
      if (!issue.assignedTo || String(issue.assignedTo) !== String(req.user.id)) {
        return res.status(403).json({ success: false, message: "Developers can only update assigned issues" });
      }
    }

    // - Testers cannot update issue details directly unless they reported it or just add comments
    if (req.user.role === "tester") {
      if (String(issue.reportedBy) !== String(req.user.id)) {
        return res.status(403).json({ success: false, message: "Testers can only update issues they reported" });
      }
    }

    // - Resolved issues cannot be edited directly (unless manager/admin)
    if (issue.status === "resolved" && req.user.role !== "admin" && req.user.role !== "manager") {
      return res.status(400).json({ success: false, message: "Resolved issues cannot be edited directly by developer/tester" });
    }

    // - Closed issues cannot be reassigned or modified
    if (issue.status === "closed") {
      return res.status(400).json({ success: false, message: "Closed issues cannot be modified" });
    }

    const { title, description, priority, severity, dueDate, assignedTo } = req.body;
    const updateData = {};

    if (title) {
      // Check duplicate title in project
      const dupTitle = await Issue.findOne({
        _id: { $ne: issue._id },
        project: issue.project,
        title: title.trim()
      });
      if (dupTitle) {
        return res.status(400).json({ success: false, message: "Duplicate issue title not allowed in the same project" });
      }
      updateData.title = title.trim();
    }

    if (description !== undefined) updateData.description = description.trim();
    
    if (priority) {
      // Only Admin / Manager can change priority
      if (req.user.role !== "admin" && req.user.role !== "manager") {
        return res.status(403).json({ success: false, message: "Only admin/manager can change issue priority" });
      }
      updateData.priority = priority.trim().toLowerCase();
    }

    if (severity) updateData.severity = severity.trim().toLowerCase();
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;

    if (assignedTo !== undefined) {
      // Only Admin / Manager can assign
      if (req.user.role !== "admin" && req.user.role !== "manager") {
        return res.status(403).json({ success: false, message: "Only admin/manager can assign issues" });
      }

      if (assignedTo) {
        const user = await User.findById(assignedTo);
        if (!user) {
          return res.status(400).json({ success: false, message: "Assigned user does not exist" });
        }
        updateData.assignedTo = user._id;
      } else {
        updateData.assignedTo = null;
      }
    }

    const updatedIssue = await Issue.findByIdAndUpdate(req.params.id, updateData, { new: true })
      .populate("project")
      .populate("assignedTo reportedBy", "-password");

    return res.status(200).json({
      success: true,
      message: "Issue updated successfully",
      data: updatedIssue
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteIssue = async (req, res) => {
  try {
    if (req.user.role !== "admin" && req.user.role !== "manager") {
      return res.status(403).json({ success: false, message: "Only admin/manager can delete issues" });
    }

    const issue = await Issue.findByIdAndDelete(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: "Issue not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Issue deleted successfully",
      data: issue
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// Q9 - Comment APIs
// ==========================================

export const createComment = async (req, res) => {
  try {
    const { issueId, message } = req.body;

    if (!issueId || !message) {
      return res.status(400).json({ success: false, message: "Issue reference and message are required" });
    }

    const issue = await Issue.findById(issueId);
    if (!issue) {
      return res.status(400).json({ success: false, message: "Issue does not exist" });
    }

    const newComment = new Comment({
      commentId: `COM${Date.now()}`,
      message: message.trim(),
      issue: issueId,
      user: req.user.id,
      createdAt: new Date()
    });

    await newComment.save();
    const populated = await Comment.findById(newComment._id).populate("user", "-password");

    return res.status(201).json({
      success: true,
      message: "Comment added successfully",
      data: populated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getComments = async (req, res) => {
  try {
    const { issueId } = req.query;
    const query = {};
    if (issueId) query.issue = issueId;

    const comments = await Comment.find(query).populate("user", "-password");
    return res.status(200).json({
      success: true,
      message: "Comments retrieved successfully",
      data: comments
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getCommentById = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id).populate("user", "-password");
    if (!comment) {
      return res.status(404).json({ success: false, message: "Comment not found" });
    }
    return res.status(200).json({
      success: true,
      message: "Comment retrieved successfully",
      data: comment
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteComment = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return res.status(404).json({ success: false, message: "Comment not found" });
    }

    // Only owner of the comment, manager, or admin can delete
    if (String(comment.user) !== String(req.user.id) && req.user.role !== "admin" && req.user.role !== "manager") {
      return res.status(403).json({ success: false, message: "Unauthorized to delete this comment" });
    }

    await Comment.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Comment deleted successfully",
      data: comment
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// Q10 - Assign Issue API
// ==========================================

export const assignIssue = async (req, res) => {
  try {
    // Only admin/manager allowed
    if (req.user.role !== "admin" && req.user.role !== "manager") {
      return res.status(403).json({ success: false, message: "Only admin/manager can assign issues" });
    }

    const { assignedTo } = req.body;
    if (!assignedTo) {
      return res.status(400).json({ success: false, message: "Assigned user ID is required" });
    }

    const issue = await Issue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: "Issue not found" });
    }

    // Closed issues cannot be assigned
    if (issue.status === "closed") {
      return res.status(400).json({ success: false, message: "Closed issues cannot be assigned" });
    }

    // Assigned user must exist
    const user = await User.findById(assignedTo);
    if (!user) {
      return res.status(400).json({ success: false, message: "Assigned user does not exist" });
    }

    issue.assignedTo = user._id;
    await issue.save();

    // Log Activity
    const newLog = new ActivityLog({
      issue: issue._id,
      user: req.user.id,
      action: "assigned",
      previousStatus: issue.status,
      newStatus: issue.status,
      timestamp: new Date()
    });
    await newLog.save();

    const populated = await Issue.findById(issue._id)
      .populate("project")
      .populate("assignedTo reportedBy", "-password");

    return res.status(200).json({
      success: true,
      message: "Issue assigned successfully",
      data: populated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// Q11 - Update Issue Status API
// ==========================================

export const updateIssueStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ success: false, message: "New status is required" });
    }

    const newStatus = status.trim().toLowerCase();
    const allowedStatus = ["open", "in-progress", "testing", "resolved", "closed"];
    if (!allowedStatus.includes(newStatus)) {
      return res.status(400).json({ success: false, message: "Invalid status value" });
    }

    const issue = await Issue.findById(req.params.id);
    if (!issue) {
      return res.status(404).json({ success: false, message: "Issue not found" });
    }

    const oldStatus = issue.status;

    // Rules:
    // 1. Closed issues cannot move back without reopen (i.e. only admin/manager can move from closed to something else)
    if (oldStatus === "closed" && req.user.role !== "admin" && req.user.role !== "manager") {
      return res.status(403).json({ success: false, message: "Only admin/manager can reopen a closed issue" });
    }

    // 2. Resolved issues cannot be edited directly by developer/tester (they can move status to closed, or if they are admin/manager)
    // Actually, "resolved issues cannot be edited directly" means we restrict changing status or fields unless allowed.
    // Let's enforce that developers can only move status of assigned issues.
    
    // 3. Testers cannot close issues directly.
    if (newStatus === "closed" && req.user.role === "tester") {
      return res.status(403).json({ success: false, message: "Testers cannot close issues directly" });
    }

    // 4. Only assigned developer can move issue to testing.
    if (newStatus === "testing" && req.user.role === "developer") {
      if (!issue.assignedTo || String(issue.assignedTo) !== String(req.user.id)) {
        return res.status(403).json({ success: false, message: "Only the assigned developer can move this issue to testing" });
      }
    }

    // Developers can update status of only assigned issues
    if (req.user.role === "developer") {
      if (!issue.assignedTo || String(issue.assignedTo) !== String(req.user.id)) {
        return res.status(403).json({ success: false, message: "Developers can only update status of assigned issues" });
      }
    }

    issue.status = newStatus;
    await issue.save();

    // Log Activity
    const newLog = new ActivityLog({
      issue: issue._id,
      user: req.user.id,
      action: newStatus === "open" && oldStatus === "closed" ? "reopened" : "status_changed",
      previousStatus: oldStatus,
      newStatus: newStatus,
      timestamp: new Date()
    });
    await newLog.save();

    const populated = await Issue.findById(issue._id)
      .populate("project")
      .populate("assignedTo reportedBy", "-password");

    return res.status(200).json({
      success: true,
      message: "Issue status updated successfully",
      data: populated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
