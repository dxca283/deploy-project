import prisma from "../database/db_conn.js";

export const authorizeRole = (allowedRoleIds = []) => {
  return (req, res, next) => {
    if (!req.user?.role_id) {
      return res.status(401).json({ message: "Unauthorized: No role assigned" });
    }

    // convert sang string để so sánh cho chắc, hoặc ép cả 2 về number
    const userRoleId = Number(req.user.role_id);

    if (!allowedRoleIds.map(Number).includes(userRoleId)) {
      return res.status(403).json({ message: "Forbidden: Access denied" });
    }

    next();
  };
};



let rightsCache = null;

// Hàm load rights vào cache
async function loadRights() {
  if (!rightsCache) {
    const rights = await prisma.rights.findMany();
    rightsCache = {};
    for (const r of rights) {
      rightsCache[r.name] = BigInt(r.flag);
    }
  }
  return rightsCache;
}

// Middleware kiểm tra quyền
export const authorizeRights = (requiredRights = []) => {
  return async (req, res, next) => {
    try {
      const rightsMap = await loadRights();
      const userRights = BigInt(req.user.permissions || 0);

      for (const right of requiredRights) {
        const flag = rightsMap[right];
        if (!flag) {
          return res.status(500).json({ message: `Unknown right: ${right}` });
        }

        // Check nếu user không có quyền này
        if ((userRights & flag) === BigInt(0)) {
          return res.status(403).json({ message: "Forbidden: Missing rights" });
        }
      }

      next();
    } catch (err) {
      console.error("authorizeRights error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  };
};

