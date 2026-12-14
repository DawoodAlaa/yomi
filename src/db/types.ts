// شكل البيانات اللي بتتحفظ على الجهاز (القسم 4 في الـ SPEC)

export type Category = 'study' | 'work' | 'project' | 'personal'

export interface Task {
  id: string
  title: string
  date: string // YYYY-MM-DD — اليوم المتخطط له
  time?: string // HH:mm
  durationMins: number
  category: Category
  done: boolean
  doneAt?: number
  goalId?: string
  goalItemId?: string
  recurrenceId?: string // موجود في النسخ المتسجلة من مهمة متكررة
  recurrenceDate?: string // اليوم الأصلي للنسخة دي من المهمة المتكررة
  dismissedCarry?: boolean // اختار «سيبهم»
}

export type RecurrenceRule = 'daily' | 'exceptFriday' | 'weekly' | 'days'

export interface Recurrence {
  id: string
  title: string
  durationMins: number
  category: Category
  time?: string
  goalId?: string
  rule: RecurrenceRule
  weekday?: number // للأسبوعي (0 = السبت)
  days?: number[] // لـ «أيام معيّنة»: أيام الأسبوع (0 = السبت … 6 = الجمعة)
  startDate: string
  endDate?: string
  skipDates: string[] // «المرة دي بس»
}

export type GoalKind = 'subject' | 'course' | 'project' | 'goal'

export interface Goal {
  id: string
  kind: GoalKind
  title: string
  deadlineId?: string
  createdAt: number
  archived?: boolean
}

export interface GoalItem {
  id: string
  goalId: string
  title: string
  done: boolean
  doneAt?: number
  order: number
}

export interface Deadline {
  id: string
  title: string
  date: string
  remindDaysBefore: 1 | 3 | 7
  goalId?: string
}

export interface Habit {
  id: string
  name: string
  order: number
  archived?: boolean
}

export interface HabitLog {
  habitId: string
  date: string
  done: boolean
}

export interface FocusSession {
  id: string
  start: number
  end: number
  mins: number
  taskId?: string
  taskTitle?: string
  goalId?: string
}

export interface PeriodGoal {
  id: string
  scope: 'week' | 'month'
  period: string // بداية الأسبوع، أو YYYY-MM
  text: string
  done: boolean
}

export type Energy = 'high' | 'mid' | 'low'

export interface DayMeta {
  date: string
  energy?: Energy
}

export interface WeeklyReview {
  weekStart: string
  wentWell: string
  improve: string
  completedAt?: number
}

export interface SleepTimes {
  wake: string
  sleep: string
}

export interface Settings {
  id: 'main' // صف واحد بس
  onboarded?: boolean // شاف شاشات البداية
  theme: 'auto' | 'light' | 'dark'
  why: string
  weeklyStudyTargetMins: number
  focus: { focusMins: 25 | 45 | 50; shortMins: 5; longMins: 15 }
  defaultPlanView: 'day' | 'week' | 'month'
  notifications: {
    morning: { on: boolean; time: string }
    night: { on: boolean; time: string }
    deadlines: boolean
    focusEnd: boolean
  }
  backup: { auto: boolean; lastAt?: number }
  sleep: {
    mode: 'same' | 'perDay'
    same: SleepTimes
    days: SleepTimes[] // 7 أيام، 0 = السبت
    split: { on: boolean; from: string; to: string }
  }
}
