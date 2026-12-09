const User = require('./models/User');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const WEEKLY_GOAL = 150;

/**
 * Returns the Date corresponding to Monday 00:00:00.000 IST for the given date's calendar week.
 */
function getWeekStartDate(date = new Date()) {
  const istTime = new Date(date.getTime() + IST_OFFSET_MS);
  const dayOfWeek = istTime.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const mondayIst = new Date(Date.UTC(
    istTime.getUTCFullYear(),
    istTime.getUTCMonth(),
    istTime.getUTCDate() + diffToMonday,
    0, 0, 0, 0
  ));

  return new Date(mondayIst.getTime() - IST_OFFSET_MS);
}

function getNextWeekResetDate(weekStartDate) {
  const start = weekStartDate ? new Date(weekStartDate) : getWeekStartDate();
  return new Date(start.getTime() + WEEK_MS);
}

function getIstDayKey(date = new Date()) {
  const istTime = new Date(date.getTime() + IST_OFFSET_MS);
  return `${istTime.getUTCFullYear()}-${istTime.getUTCMonth()}-${istTime.getUTCDate()}`;
}

/**
 * Resets user.weeklyScore to 0 when the calendar week crosses Monday 00:00 IST,
 * while preserving lifetime user.totalScore.
 */
async function checkAndResetWeeklyScore(user, { autoSave = true } = {}) {
  if (!user) return false;

  const currentMonday = getWeekStartDate(new Date());
  const storedStart = user.weekStartDate ? new Date(user.weekStartDate) : null;
  let modified = false;

  if (!storedStart || Number.isNaN(storedStart.getTime()) || storedStart.getTime() < currentMonday.getTime()) {
    user.weeklyScore = 0;
    user.weekStartDate = currentMonday;
    modified = true;
  }

  if (typeof user.totalScore !== 'number') {
    user.totalScore = 0;
    modified = true;
  }
  if (typeof user.weeklyScore !== 'number') {
    user.weeklyScore = 0;
    modified = true;
  }
  if (typeof user.streakDays !== 'number') {
    user.streakDays = 0;
    modified = true;
  }
  if (!Array.isArray(user.badges)) {
    user.badges = [];
    modified = true;
  }

  if (modified && autoSave && typeof user.save === 'function') {
    await user.save();
  }

  return modified;
}

function updateStreak(user, now = new Date()) {
  const todayKey = getIstDayKey(now);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayKey = getIstDayKey(yesterday);

  if (!user.lastActivityDate) {
    user.streakDays = 1;
    user.lastActivityDate = now;
    return;
  }

  const lastKey = getIstDayKey(new Date(user.lastActivityDate));
  if (lastKey === todayKey) {
    if (!user.streakDays || user.streakDays < 1) {
      user.streakDays = 1;
    }
    user.lastActivityDate = now;
    return;
  }

  if (lastKey === yesterdayKey) {
    user.streakDays = (user.streakDays || 0) + 1;
  } else {
    user.streakDays = 1;
  }
  user.lastActivityDate = now;
}

function evaluateBadges(user, options = {}) {
  const existing = new Set(Array.isArray(user.badges) ? user.badges : []);
  const newlyUnlocked = [];

  const tryUnlock = (badgeName, condition) => {
    if (condition && !existing.has(badgeName)) {
      existing.add(badgeName);
      newlyUnlocked.push(badgeName);
    }
  };

  tryUnlock('Fast Learner', user.totalScore >= 20);
  tryUnlock('Note Taker', options.reason === 'notes');
  tryUnlock('Quiz Master', Boolean(options.quizMaster));
  tryUnlock('Interview Ready', options.reason === 'interview');
  tryUnlock('Weekly Topper', user.weeklyScore >= 100);
  tryUnlock('Dedicated Scholar', user.totalScore >= 250);

  if (newlyUnlocked.length > 0) {
    user.badges = Array.from(existing);
  }
  return newlyUnlocked;
}

async function awardPoints(userId, points, options = {}) {
  const user = await User.findById(userId);
  if (!user) return null;

  await checkAndResetWeeklyScore(user, { autoSave: false });

  const safePoints = Math.max(0, Number(points) || 0);
  user.weeklyScore = (user.weeklyScore || 0) + safePoints;
  user.totalScore = (user.totalScore || 0) + safePoints;

  if (safePoints > 0) {
    updateStreak(user);
  }

  const newBadges = evaluateBadges(user, options);
  await user.save();

  return {
    weeklyScore: user.weeklyScore,
    totalScore: user.totalScore,
    weekStartDate: user.weekStartDate,
    nextResetDate: getNextWeekResetDate(user.weekStartDate),
    weeklyGoal: WEEKLY_GOAL,
    streakDays: user.streakDays || 0,
    badges: user.badges || [],
    earnedPoints: safePoints,
    newBadges
  };
}

function formatUserPayload(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    totalScore: user.totalScore || 0,
    weeklyScore: user.weeklyScore || 0,
    weekStartDate: user.weekStartDate || getWeekStartDate(),
    nextResetDate: getNextWeekResetDate(user.weekStartDate),
    weeklyGoal: WEEKLY_GOAL,
    streakDays: user.streakDays || 0,
    badges: Array.isArray(user.badges) ? user.badges : []
  };
}

module.exports = {
  WEEKLY_GOAL,
  getWeekStartDate,
  getNextWeekResetDate,
  checkAndResetWeeklyScore,
  awardPoints,
  formatUserPayload
};
