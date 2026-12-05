/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable prettier/prettier */
 // tslint:disable
// graphql typescript definitions


  export interface IGraphQLResponseRoot {
    data?: IQuery | IMutation | ISubscription;
    errors?: Array<IGraphQLResponseError>;
  }

  export interface IGraphQLResponseError {
    message: string;            // Required for all errors
    locations?: Array<IGraphQLResponseErrorLocation>;
    [propName: string]: any;    // 7.2.2 says 'GraphQL servers may provide additional entries to error'
  }

  export interface IGraphQLResponseErrorLocation {
    line: number;
    column: number;
  }

  /**
    description: Query type for all get requests which will not change persistent data
  */
  export interface IQuery {
    __typename?: "Query";
    status?: IStatusQueryType | null;
    _service?: IGraphqlFederation | null;
    /**
    description: The caller: role GUEST until a valid token is sent. Signing in records the account (first / last seen)
  */
    me: IMe;
    /**
    description: Who the caller is (a quick check: GUEST/USER/ADMIN)
  */
    viewer: IViewer;
    /**
    description: A form definition in the caller language: fields, options, rules
  */
    form: IFormDefinition;
    /**
    description: The caller's todos: open first, the nearest due date first
  */
    todos: Array<ITodo>;
    /**
    description: One of the caller’s todos
  */
    todo: ITodo;
}

  
  export interface IStatusQueryType {
    __typename?: "StatusQueryType";
    status?: string | null;
}

  
  export interface IGraphqlFederation {
    __typename?: "GraphqlFederation";
    sdl?: string | null;
}

  /**
    description: The signed-in person (a guest: viewer only)
  */
  export interface IMe {
    __typename?: "Me";
    viewer: IViewer;
    /**
    description: When this account first signed in here
  */
    firstSeenAt?: string | null;
}

  /**
    description: Who the current request is, as the API sees them
  */
  export interface IViewer {
    __typename?: "Viewer";
    /**
    description: Account id (Firebase uid), or "guest"
  */
    id: string;
    /**
    description: GUEST (not signed in), USER or ADMIN
  */
    role: string;
    /**
    description: Account e-mail
  */
    email?: string | null;
    /**
    description: Has the e-mail been verified
  */
    emailVerified: boolean;
    /**
    description: Display name
  */
    name?: string | null;
    /**
    description: Avatar URL
  */
    picture?: string | null;
}

  /**
    description: A form defined on the server (@starter/shared forms): rendered by the page, validated by both with the same rules
  */
  export interface IFormDefinition {
    __typename?: "FormDefinition";
    /**
    description: Form name
  */
    name: string;
    fields: Array<IFormField>;
}

  
  export interface IFormField {
    __typename?: "FormField";
    /**
    description: The input field it fills
  */
    name: string;
    type: IFormFieldTypeEnum;
    /**
    description: In the caller language
  */
    label: string;
    placeholder?: string | null;
    hint?: string | null;
    required: boolean;
    min?: number | null;
    max?: number | null;
    maxLength?: number | null;
    /**
    description: A regular expression the value must match
  */
    pattern?: string | null;
    /**
    description: Fixed options (empty when the page supplies them)
  */
    options: Array<IFormOption>;
    optionsFrom?: IFormOptionSourceEnum | null;
    visibleWhen?: IFormCondition | null;
    /**
    description: The starting value
  */
    value?: string | null;
    /**
    description: Half a row on a wide screen
  */
    half: boolean;
}

export   /**
    description: How a field is entered
  */
  type IFormFieldTypeEnum = 'TEXT' | 'TEXTAREA' | 'NUMBER' | 'MONEY' | 'DATE' | 'EMAIL' | 'SELECT' | 'CHECKBOX';

  
  export interface IFormOption {
    __typename?: "FormOption";
    /**
    description: Sent value
  */
    value: string;
    /**
    description: Shown label
  */
    label: string;
}

export   /**
    description: Options the page fills from its own data
  */
  type IFormOptionSourceEnum = 'USERS';

  /**
    description: Shown only while another field has one of these values
  */
  export interface IFormCondition {
    __typename?: "FormCondition";
    /**
    description: The other field
  */
    field: string;
    /**
    description: Its values
  */
    in: Array<string>;
}

  /**
    description: One of the signed-in person's todos
  */
  export interface ITodo {
    __typename?: "Todo";
    /**
    description: Todo id
  */
    id: string;
    /**
    description: What needs doing
  */
    title: string;
    /**
    description: Notes
  */
    notes?: string | null;
    /**
    description: LOW, NORMAL or HIGH
  */
    priority: string;
    /**
    description: Due date, YYYY-MM-DD
  */
    dueDate?: string | null;
    /**
    description: Done
  */
    done: boolean;
    /**
    description: When it was done (ISO)
  */
    doneAt?: string | null;
    /**
    description: Open, and the due date has passed
  */
    overdue: boolean;
    /**
    description: Created (ISO)
  */
    createdAt: string;
    /**
    description: Last changed (ISO)
  */
    updatedAt: string;
}

  /**
    description: Mutation type for all requests which will change persistent data
  */
  export interface IMutation {
    __typename?: "Mutation";
    /**
    description: Add a todo (checked with the `todo` form)
  */
    createTodo: ITodo;
    /**
    description: Change a todo: only the fields that change
  */
    updateTodo: ITodo;
    /**
    description: Tick a todo off, or open it again
  */
    setTodoDone: ITodo;
    /**
    description: Delete a todo
  */
    deleteTodo: boolean;
    /**
    description: SYSTEM only (the scheduler lambda, with the service key): the daily cleanup. Safe to call more than once a day
  */
    runDailyJobs: IJobReport;
}

  /**
    description: A new todo - checked with the `todo` form
  */
  export interface ITodoInput {
    title: string;
    notes?: string | null;
    priority?: string | null;
    /**
    description: YYYY-MM-DD, or empty for none
  */
    dueDate?: string | null;
}

  /**
    description: Only the fields that change
  */
  export interface ITodoUpdateInput {
    title?: string | null;
    notes?: string | null;
    priority?: string | null;
    /**
    description: YYYY-MM-DD, or empty for none
  */
    dueDate?: string | null;
}

  /**
    description: What a run of the daily jobs did
  */
  export interface IJobReport {
    __typename?: "JobReport";
    /**
    description: The day it ran for, YYYY-MM-DD
  */
    date: string;
    /**
    description: Done todos older than KEEP_DONE_DAYS, deleted
  */
    removed: number;
}

  /**
    description: Subscription type for all subscriptions via pub sub
  */
  export interface ISubscription {
    __typename?: "Subscription";
    /**
    description: A change of the signed-in person's todos, on any device
  */
    todoChanged: ITodoChange;
}

  /**
    description: A todo of the person changed - on any of their devices
  */
  export interface ITodoChange {
    __typename?: "TodoChange";
    todo: ITodo;
    /**
    description: It was deleted (`todo` is its last state)
  */
    deleted: boolean;
}


// tslint:enable
