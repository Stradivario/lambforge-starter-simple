/** Texts of the `todos` feature (the example). `bg` is typed by `en`. */
const en = {
  'todos.title': 'Todos',
  'todos.lead':
    'Yours only. They follow you to every device the moment they change.',
  'todos.new': 'New todo',
  'todos.add': 'Add',
  'todos.edit': 'Edit',
  'todos.delete': 'Delete',
  'todos.delete.confirm': 'Delete it?',
  'todos.done': 'Done',
  'todos.reopen': 'Open again',
  'todos.tab.open': 'Open',
  'todos.tab.done': 'Done',
  'todos.tab.all': 'All',
  'todos.empty.open': 'Nothing to do. Add the first one above.',
  'todos.empty.done': 'Nothing ticked off yet.',
  'todos.empty.all': 'No todos yet.',
  'todos.no-due': 'No due date',
  'todos.priority.LOW': 'Low',
  'todos.priority.NORMAL': 'Normal',
  'todos.priority.HIGH': 'High',
} as const;

const bg: Record<keyof typeof en, string> = {
  'todos.title': 'Задачи',
  'todos.lead':
    'Само ваши. Следват ви на всяко устройство в мига, в който се променят.',
  'todos.new': 'Нова задача',
  'todos.add': 'Добави',
  'todos.edit': 'Редактирай',
  'todos.delete': 'Изтрий',
  'todos.delete.confirm': 'Да се изтрие ли?',
  'todos.done': 'Готово',
  'todos.reopen': 'Отвори отново',
  'todos.tab.open': 'Отворени',
  'todos.tab.done': 'Приключени',
  'todos.tab.all': 'Всички',
  'todos.empty.open': 'Нищо за вършене. Добавете първата задача отгоре.',
  'todos.empty.done': 'Още нищо не е отметнато.',
  'todos.empty.all': 'Още няма задачи.',
  'todos.no-due': 'Без срок',
  'todos.priority.LOW': 'Нисък',
  'todos.priority.NORMAL': 'Нормален',
  'todos.priority.HIGH': 'Висок',
};

export const todos = { en, bg };
