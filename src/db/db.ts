// قاعدة البيانات الوحيدة للتطبيق كله (IndexedDB عن طريق Dexie).
// كل الشاشات بتقرا وتكتب هنا، فأي تغيير بيبان في كل مكان على طول.
import Dexie, { type EntityTable, type Table } from 'dexie'
import type {
  DayMeta,
  Deadline,
  FocusSession,
  Goal,
  GoalItem,
  Habit,
  HabitLog,
  PeriodGoal,
  Recurrence,
  Settings,
  Task,
  WeeklyReview,
} from './types'

export class YomiDB extends Dexie {
  tasks!: EntityTable<Task, 'id'>
  recurrences!: EntityTable<Recurrence, 'id'>
  goals!: EntityTable<Goal, 'id'>
  goalItems!: EntityTable<GoalItem, 'id'>
  deadlines!: EntityTable<Deadline, 'id'>
  habits!: EntityTable<Habit, 'id'>
  habitLogs!: Table<HabitLog, [string, string]>
  focusSessions!: EntityTable<FocusSession, 'id'>
  periodGoals!: EntityTable<PeriodGoal, 'id'>
  dayMeta!: EntityTable<DayMeta, 'date'>
  weeklyReviews!: EntityTable<WeeklyReview, 'weekStart'>
  settings!: EntityTable<Settings, 'id'>

  constructor() {
    super('yomi')
    this.version(2).stores({
      tasks: 'id, date, goalId, goalItemId, recurrenceId',
      recurrences: 'id',
      goals: 'id, kind, deadlineId, createdAt',
      goalItems: 'id, goalId, order',
      deadlines: 'id, date, goalId',
      habits: 'id, order',
      habitLogs: '[habitId+date], habitId, date',
      focusSessions: 'id, start, taskId, goalId',
      periodGoals: 'id, [scope+period]',
      dayMeta: 'date',
      weeklyReviews: 'weekStart',
      settings: 'id',
    })
  }
}

export const db = new YomiDB()

export const newId = () => crypto.randomUUID()

// كل الجداول — بنستخدمها في النسخة الاحتياطية
export const ALL_TABLES = [
  'tasks',
  'recurrences',
  'goals',
  'goalItems',
  'deadlines',
  'habits',
  'habitLogs',
  'focusSessions',
  'periodGoals',
  'dayMeta',
  'weeklyReviews',
  'settings',
] as const

// اطلب من المتصفح إنه ميمسحش البيانات لوحده
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    /* مش مدعوم — مفيش مشكلة */
  }
}
