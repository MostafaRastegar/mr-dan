/**
 * Composition root for the RAG module.
 *
 * Lazy + cached on globalThis in dev (prevents HMR from duplicating
 * adapters / connections). Everything is wired here; route handlers only
 * call getContainer() and delegate to use cases.
 */

import { ChromaVectorStore } from "@/modules/rag/infrastructure/chroma-vector-store";
import { HybridRetriever } from "@/modules/rag/infrastructure/hybrid-retriever";
import { LLMReranker } from "@/modules/rag/infrastructure/llm-reranker";
import { MemoryCache } from "@/modules/rag/infrastructure/cache";
import { OpenRouterEmbeddingProvider } from "@/modules/rag/infrastructure/openrouter-embedding";
import { OpenRouterLLMProvider } from "@/modules/rag/infrastructure/openrouter-llm";
import { env } from "@/shared/env";
import { PrismaDocumentRepository } from "@/modules/rag/infrastructure/prisma-document-repository";
import { PrismaIngestionRunRepository } from "@/modules/rag/infrastructure/prisma-ingestion-run-repository";
import { PrismaConversationRepository } from "@/modules/rag/infrastructure/prisma-conversation-repository";
import { PrismaMessageRepository } from "@/modules/rag/infrastructure/prisma-message-repository";
import { ChromaHealthProbe } from "@/modules/rag/infrastructure/chroma-health";
import { PostgresHealthProbe } from "@/modules/rag/infrastructure/postgres-health";
import { AskQuestionUseCase } from "@/modules/rag/application/ask-question";
import { IngestDocumentUseCase } from "@/modules/rag/application/ingest-document";
import { SearchKnowledgeUseCase } from "@/modules/rag/application/search-knowledge";
import { ListDocumentsUseCase } from "@/modules/rag/application/list-documents";
import { ManageDocumentsUseCase } from "@/modules/rag/application/manage-documents";
import { ConversationUseCase } from "@/modules/rag/application/conversation";
import { AdminChunksUseCase } from "@/modules/rag/application/admin-chunks";
import { AdminStatsUseCase } from "@/modules/rag/application/admin-stats";
import { TextSplitter } from "@/modules/rag/application/text-splitter";
import type { HealthProbe } from "@/modules/rag/domain/ports";
import {
  LoginUserUseCase,
  LogoutUserUseCase,
  RegisterUserUseCase,
} from "@/modules/advising/application/auth";
import { ResolveSessionUseCase } from "@/modules/advising/application/session";
import {
  GetProfileUseCase,
  UpdateProfileUseCase,
} from "@/modules/advising/application/profile";
import {
  AssignStudentToGroupUseCase,
  CounselorRosterUseCase,
  CreateGroupUseCase,
} from "@/modules/advising/application/groups";
import {
  ListWeeklyScheduleUseCase,
  CreateScheduleEntryUseCase,
  UpdateScheduleEntryUseCase,
  DeleteScheduleEntryUseCase,
} from "@/modules/advising/application/schedule";
import {
  ListHomeworkUseCase,
  CreateHomeworkUseCase,
  SetHomeworkCompletionUseCase,
  DeleteHomeworkUseCase,
} from "@/modules/advising/application/homework";
import {
  GetNutritionOverviewUseCase,
  SaveMealPlanUseCase,
  UpdatePhysicalProfileUseCase,
} from "@/modules/advising/application/nutrition";
import {
  GetWeeklyGoalUseCase,
  ToggleStudyBlockUseCase,
  SetStudyMinutesUseCase,
  SetSubjectTestsUseCase,
} from "@/modules/advising/application/weekly-goal";
import {
  GetStudyProfileUseCase,
  UpdateStudyProfileUseCase,
  SaveExamResultUseCase,
  AddSupplementaryCourseUseCase,
  DeleteSupplementaryCourseUseCase,
} from "@/modules/advising/application/study-profile";
import {
  ListSchoolProgramUseCase,
  AddSchoolProgramEntryUseCase,
  DeleteSchoolProgramEntryUseCase,
} from "@/modules/advising/application/school-program";
import {
  GetStudentStudyPlanUseCase,
  SaveStudyPlanHeaderUseCase,
  AddStudyPlanEntryUseCase,
  DeleteStudyPlanEntryUseCase,
} from "@/modules/advising/application/study-plan";
import { GetLeisureSuggestionUseCase } from "@/modules/advising/application/leisure";
import { GetDashboardOverviewUseCase } from "@/modules/advising/application/dashboard";
import { GetCatalogOptionsUseCase } from "@/modules/advising/application/catalog-options";
import {
  GetOnboardingStatusUseCase,
  type OnboardingStatusReader,
} from "@/modules/advising/application/profile-onboarding";
import { ToggleMealSlotUseCase } from "@/modules/advising/application/nutrition";
import {
  ChangeUserRoleUseCase,
  ListUsersUseCase,
  ListCounselorsUseCase,
  SupportUserUseCase,
} from "@/modules/advising/application/admin-users";
import {
  ManageBooksUseCase,
  ManageChaptersUseCase,
  ManageLabelCatalogUseCase,
  ManageSubjectsUseCase,
} from "@/modules/advising/application/catalog-admin";
import {
  GetDayBudgetUseCase,
  SetFreeTimeBudgetUseCase,
} from "@/modules/advising/application/free-time";
import {
  CreateExamOccurrenceUseCase,
  GetExamEditorUseCase,
  ListExamFormOptionsUseCase,
  ListExamOccurrencesUseCase,
  SaveExamBudgetUseCase,
  SaveExamWeightsUseCase,
  UpdateExamOccurrenceUseCase,
} from "@/modules/advising/application/exam-admin";
import {
  GetExamEntryUseCase,
  ListExamResultsUseCase,
  SaveExamEntryUseCase,
} from "@/modules/advising/application/exam-entry";
import {
  GetSchoolGradesUseCase,
  SaveSchoolGradeUseCase,
} from "@/modules/advising/application/school-grade";
import { GetStudentContextUseCase } from "@/modules/advising/application/student-context";
import { GetCounselorDashboardUseCase } from "@/modules/advising/application/counselor-dashboard";
import { GetAdminDashboardUseCase } from "@/modules/advising/application/admin-dashboard";
import {
  CreateReviewRequestUseCase,
  ListReviewRequestsUseCase,
  ReviewRequestStatsUseCase,
  TransitionReviewRequestUseCase,
  type ReviewStatsReader,
} from "@/modules/advising/application/review-request";
import {
  AssignTicketUseCase,
  CreateTicketUseCase,
  GetTicketUseCase,
  ListActiveTicketCategoriesUseCase,
  ListTicketsUseCase,
  ManageTicketCategoriesUseCase,
  ReplyTicketUseCase,
  TicketStatsUseCase,
  UpdateTicketStatusUseCase,
} from "@/modules/advising/application/support-ticket";
import {
  GeneratePlansBatchUseCase,
  GenerateStudentPlanUseCase,
  type BatchGeneration,
} from "@/modules/advising/application/ai-advisor";
import { ManageTermsUseCase } from "@/modules/advising/application/term-catalog";
import {
  DeleteHomeworkPlanUseCase,
  PlanHomeworkTimeUseCase,
} from "@/modules/advising/application/homework-plan";
import type { Chapter } from "@/modules/advising/domain/models";
import type {
  AdminUsersRepositoryPort,
  UserRepositoryPort,
} from "@/modules/advising/domain/ports";
import {
  PrismaUserRepository,
} from "@/modules/advising/infrastructure/prisma-user-repository";
import { PrismaSessionRepository } from "@/modules/advising/infrastructure/prisma-session-repository";
import { PrismaGroupRepository } from "@/modules/advising/infrastructure/prisma-group-repository";
import { PrismaScheduleRepository } from "@/modules/advising/infrastructure/prisma-schedule-repository";
import { PrismaHomeworkRepository } from "@/modules/advising/infrastructure/prisma-homework-repository";
import { PrismaFreeTimeBudgetRepository } from "@/modules/advising/infrastructure/prisma-free-time-budget-repository";
import { PrismaHomeworkPlanRepository } from "@/modules/advising/infrastructure/prisma-homework-plan-repository";
import { PrismaMealPlanRepository } from "@/modules/advising/infrastructure/prisma-meal-plan-repository";
import { PrismaWeeklyGoalRepository } from "@/modules/advising/infrastructure/prisma-weekly-goal-repository";
import { PrismaCatalogRepository } from "@/modules/advising/infrastructure/prisma-catalog-repository";
import { PrismaChapterRepository } from "@/modules/advising/infrastructure/prisma-chapter-repository";
import { PrismaSchoolProgramRepository } from "@/modules/advising/infrastructure/prisma-school-program-repository";
import { PrismaStudyPlanRepository } from "@/modules/advising/infrastructure/prisma-study-plan-repository";
import { PrismaStudentExamResultRepository } from "@/modules/advising/infrastructure/prisma-student-exam-result-repository";
import { PrismaExamBudgetRepository } from "@/modules/advising/infrastructure/prisma-exam-budget-repository";
import { PrismaExamEntryRepository } from "@/modules/advising/infrastructure/prisma-exam-entry-repository";
import { PrismaSchoolGradeRepository } from "@/modules/advising/infrastructure/prisma-school-grade-repository";
import { PrismaTermRepository } from "@/modules/advising/infrastructure/prisma-term-repository";
import { PrismaSupplementaryCourseRepository } from "@/modules/advising/infrastructure/prisma-supplementary-course-repository";
import { PrismaCatalogAdminRepository } from "@/modules/advising/infrastructure/prisma-catalog-admin-repository";
import { PrismaAdminUsersRepository } from "@/modules/advising/infrastructure/prisma-admin-users-repository";
import { PrismaAdminMetricsRepository } from "@/modules/advising/infrastructure/prisma-admin-metrics";
import { PrismaProposalRepository } from "@/modules/advising/infrastructure/prisma-proposal-repository";
import { PrismaReviewRequestRepository } from "@/modules/advising/infrastructure/prisma-review-request-repository";
import { PrismaSupportTicketRepository } from "@/modules/advising/infrastructure/prisma-support-ticket-repository";
import { PrismaTicketCategoryRepository } from "@/modules/advising/infrastructure/prisma-ticket-category-repository";
import { OpenRouterPlanModel } from "@/modules/advising/infrastructure/openrouter-plan-model";
import { ScryptAuthCrypto } from "@/modules/advising/infrastructure/auth-crypto";
import { InMemoryExamData } from "../../test/fakes/in-memory-exam-data";
import { InMemoryStudentSnapshot } from "../../test/fakes/in-memory-student-snapshot";
import { InMemoryCounselorDashboard } from "../../test/fakes/counselor-dashboard";
import {
  InMemoryAdminMetrics,
  InMemoryRagStats,
} from "../../test/fakes/admin-dashboard";
import {
  FakeCatalogRepository,
  FakeChapterRepository,
} from "../../test/fakes/advisor-program";
import { InMemoryReviewRequests } from "../../test/fakes/in-memory-review-request-repo";
import { InMemorySupportTickets } from "../../test/fakes/in-memory-support-tickets";
import { InMemoryTicketCategories } from "../../test/fakes/in-memory-ticket-categories";
import { adminUsersMock } from "../../test/fakes/admin-users";
import { adminCatalogMock } from "../../test/fakes/admin-catalog";
import { InMemoryBatchGeneration } from "../../test/fakes/in-memory-batch-generation";
import { InMemoryDashboardOverview } from "../../test/fakes/dashboard";
import { InMemoryOnboardingStatus } from "../../test/fakes/onboarding";
import {
  InMemoryCatalogOptions,
  InMemoryCounselorRoster,
  InMemoryDayBudget,
  InMemoryHomework,
  InMemoryLeisure,
  InMemoryNutrition,
  InMemoryProfile,
  InMemorySchoolProgram,
  InMemoryStudyPlan,
  InMemoryStudyProfile,
  demoChapters,
  MOCK_CATALOG_FIELDS,
  MOCK_CATALOG_GRADES,
  MOCK_CATALOG_SUBJECTS,
} from "../../test/fakes/advising-reads";

type Container = {
  healthProbes: {
    postgres: PostgresHealthProbe;
    chroma: ChromaHealthProbe;
  };
  ingestDocument: IngestDocumentUseCase;
  searchKnowledge: SearchKnowledgeUseCase;
  askQuestion: AskQuestionUseCase;
  listDocuments: ListDocumentsUseCase;
  manageDocuments: ManageDocumentsUseCase;
  conversation: ConversationUseCase;
  adminChunks: AdminChunksUseCase;
  adminStats: AdminStatsUseCase;
  advising: {
    registerUser: RegisterUserUseCase;
    loginUser: LoginUserUseCase;
    logoutUser: LogoutUserUseCase;
    resolveSession: ResolveSessionUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    getProfile: Pick<GetProfileUseCase, "execute">;
    /** Onboarding progress + stored flag; `UI_MOCK=1` swaps in the fake. */
    onboarding: OnboardingStatusReader;
    updateProfile: UpdateProfileUseCase;
    createGroup: CreateGroupUseCase;
    assignStudent: AssignStudentToGroupUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    counselorRoster: Pick<CounselorRosterUseCase, "execute">;
    listWeeklySchedule: ListWeeklyScheduleUseCase;
    createScheduleEntry: CreateScheduleEntryUseCase;
    updateScheduleEntry: UpdateScheduleEntryUseCase;
    deleteScheduleEntry: DeleteScheduleEntryUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    listHomework: Pick<ListHomeworkUseCase, "execute">;
    createHomework: CreateHomeworkUseCase;
    setHomeworkCompletion: SetHomeworkCompletionUseCase;
    deleteHomework: DeleteHomeworkUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    getDayBudget: Pick<GetDayBudgetUseCase, "execute">;
    setFreeTimeBudget: SetFreeTimeBudgetUseCase;
    planHomeworkTime: PlanHomeworkTimeUseCase;
    deleteHomeworkPlan: DeleteHomeworkPlanUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    getNutritionOverview: Pick<GetNutritionOverviewUseCase, "execute">;
    updatePhysicalProfile: UpdatePhysicalProfileUseCase;
    saveMealPlan: SaveMealPlanUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    getLeisureSuggestion: Pick<GetLeisureSuggestionUseCase, "execute">;
    /** Always wired; the `UI_MOCK=1` branch swaps in the in-memory read model. */
    dashboardOverview: Pick<GetDashboardOverviewUseCase, "execute">;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    catalogOptions: Pick<GetCatalogOptionsUseCase, "execute">;
    toggleMealSlot: ToggleMealSlotUseCase;
    getWeeklyGoal: GetWeeklyGoalUseCase;
    toggleStudyBlock: ToggleStudyBlockUseCase;
    setStudyMinutes: SetStudyMinutesUseCase;
    setSubjectTests: SetSubjectTestsUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    getStudyProfile: Pick<GetStudyProfileUseCase, "execute">;
    updateStudyProfile: UpdateStudyProfileUseCase;
    saveExamResult: SaveExamResultUseCase;
    addSupplementaryCourse: AddSupplementaryCourseUseCase;
    deleteSupplementaryCourse: DeleteSupplementaryCourseUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    listSchoolProgram: Pick<ListSchoolProgramUseCase, "execute">;
    addSchoolProgramEntry: AddSchoolProgramEntryUseCase;
    deleteSchoolProgramEntry: DeleteSchoolProgramEntryUseCase;
    /** Always wired; the `UI_MOCK=1` branch swaps in the read fake. */
    getStudentStudyPlan: Pick<GetStudentStudyPlanUseCase, "execute">;
    getStudentContext: GetStudentContextUseCase;
    counselorDashboard: GetCounselorDashboardUseCase;
    saveStudyPlanHeader: SaveStudyPlanHeaderUseCase;
    addStudyPlanEntry: AddStudyPlanEntryUseCase;
    deleteStudyPlanEntry: DeleteStudyPlanEntryUseCase;
    listChapters: () => Promise<Chapter[]>;
    /** Always wired; the `UI_MOCK=1` branch swaps in the in-memory fake. */
    generateStudentPlan: Pick<GenerateStudentPlanUseCase, "execute">;
    reviewRequests: {
      create: CreateReviewRequestUseCase;
      list: ListReviewRequestsUseCase;
      transition: TransitionReviewRequestUseCase;
      stats: ReviewRequestStatsUseCase;
    } | null;
    tickets: {
      create: CreateTicketUseCase;
      list: ListTicketsUseCase;
      get: GetTicketUseCase;
      reply: ReplyTicketUseCase;
      status: UpdateTicketStatusUseCase;
      assign: AssignTicketUseCase;
      stats: TicketStatsUseCase;
    } | null;
    /** Category option list + support-unit CRUD; the mock shares the ticket fake. */
    ticketCategories: {
      listActive: ListActiveTicketCategoriesUseCase;
      manage: ManageTicketCategoriesUseCase;
    } | null;
    /** Always wired; the `UI_MOCK=1` branch swaps in the in-memory batch. */
    batchGeneration: BatchGeneration | null;
    /** Real Prisma adapters; the `UI_MOCK=1` branch swaps in the fakes. */
    examData: {
      getExamEditor: GetExamEditorUseCase;
      listExamFormOptions: ListExamFormOptionsUseCase;
      listExamOccurrences: ListExamOccurrencesUseCase;
      createExamOccurrence: CreateExamOccurrenceUseCase;
      updateExamOccurrence: UpdateExamOccurrenceUseCase;
      saveExamBudget: SaveExamBudgetUseCase;
      saveExamWeights: SaveExamWeightsUseCase;
      getExamEntry: GetExamEntryUseCase;
      listExamResults: ListExamResultsUseCase;
      saveExamEntry: SaveExamEntryUseCase;
      getSchoolGrades: GetSchoolGradesUseCase;
      saveSchoolGrade: SaveSchoolGradeUseCase;
    };
    admin: {
      dashboard: GetAdminDashboardUseCase;
      terms: ManageTermsUseCase;
      listUsers: ListUsersUseCase;
      listCounselors: ListCounselorsUseCase;
      changeUserRole: ChangeUserRoleUseCase;
      support: SupportUserUseCase;
      fields: ManageLabelCatalogUseCase;
      grades: ManageLabelCatalogUseCase;
      needs: ManageLabelCatalogUseCase;
      exams: ManageLabelCatalogUseCase;
      subjects: ManageSubjectsUseCase;
      books: ManageBooksUseCase;
      chapters: ManageChaptersUseCase;
    };
  };
};

const globalForContainer = globalThis as unknown as {
  __mrDanContainer?: Container;
  __mrDanContainerVersion?: number;
};

/**
 * Bump when the container's shape changes: the cache lives on `globalThis`
 * across HMR, so adding keys stays invisible to an already-running dev server.
 */
const CONTAINER_VERSION = 31;

function build(): Container {
  const documentRepository = new PrismaDocumentRepository();
  const ingestionRunRepository = new PrismaIngestionRunRepository();
  const conversationRepository = new PrismaConversationRepository();
  const messageRepository = new PrismaMessageRepository();
  const vectorStore = new ChromaVectorStore();
  const embeddingProvider = new OpenRouterEmbeddingProvider();
  const textSplitter = new TextSplitter({
    chunkSize: 800,
    chunkOverlap: 120,
  });

  const retriever = new HybridRetriever({
    vectorStore,
    embeddingProvider,
    bm25Weight: env.HYBRID_BM25_WEIGHT,
    rrfK: 60,
  });

  const llm = new OpenRouterLLMProvider();
  const reranker = new LLMReranker(llm);
  const cache = new MemoryCache();

  const ingestDocument = new IngestDocumentUseCase(
    documentRepository,
    vectorStore,
    embeddingProvider,
    textSplitter,
    ingestionRunRepository,
  );

  const searchKnowledge = new SearchKnowledgeUseCase(
    embeddingProvider,
    retriever,
    llm,
  );

  const askQuestion = new AskQuestionUseCase(
    searchKnowledge,
    embeddingProvider,
    retriever,
    reranker,
    llm,
    cache,
  );

  const listDocuments = new ListDocumentsUseCase(documentRepository);
  const manageDocuments = new ManageDocumentsUseCase(documentRepository, vectorStore);
  const conversation = new ConversationUseCase(conversationRepository, messageRepository);
  const adminChunks = new AdminChunksUseCase(vectorStore);
  const adminStats = new AdminStatsUseCase(
    documentRepository,
    vectorStore,
    conversationRepository,
    cache,
    {
      postgres: new PostgresHealthProbe(),
      chroma: new ChromaHealthProbe(),
    },
  );

  return {
    healthProbes: {
      postgres: new PostgresHealthProbe(),
      chroma: new ChromaHealthProbe(),
    },
    ingestDocument,
    searchKnowledge,
    askQuestion,
    listDocuments,
    manageDocuments,
    conversation,
    adminChunks,
    adminStats,
    advising: buildAdvising(adminStats),
  };
}

function buildAdvising(ragStats: Pick<AdminStatsUseCase, "execute">): Container["advising"] {
  const users = new PrismaUserRepository();
  const sessions = new PrismaSessionRepository();
  const groups = new PrismaGroupRepository();
  const schedule = new PrismaScheduleRepository();
  const homework = new PrismaHomeworkRepository();
  const budget = new PrismaFreeTimeBudgetRepository();
  const plans = new PrismaHomeworkPlanRepository();
  const mealPlans = new PrismaMealPlanRepository();
  const goals = new PrismaWeeklyGoalRepository();
  const catalogs = new PrismaCatalogRepository();
  const chapters = new PrismaChapterRepository();
  const schoolProgram = new PrismaSchoolProgramRepository();
  const studyPlans = new PrismaStudyPlanRepository();
  const studentExamResults = new PrismaStudentExamResultRepository();
  const supplementaryCourses = new PrismaSupplementaryCourseRepository();
  const catalogAdmin = new PrismaCatalogAdminRepository();
  const adminUsers = new PrismaAdminUsersRepository();
  const examBudgets = new PrismaExamBudgetRepository();
  const examEntries = new PrismaExamEntryRepository();
  const schoolGrades = new PrismaSchoolGradeRepository();
  const termRepository = new PrismaTermRepository();
  const ticketRepository = new PrismaSupportTicketRepository();
  const ticketCategoryRepository = new PrismaTicketCategoryRepository();
  const crypto = new ScryptAuthCrypto();
  const saveMealPlan = new SaveMealPlanUseCase(users, mealPlans);
  const listHomework = new ListHomeworkUseCase(users, homework);
  const getNutritionOverview = new GetNutritionOverviewUseCase(users, mealPlans);
  const getDayBudget = new GetDayBudgetUseCase(users, schedule, homework, budget, plans);
  const getStudentStudyPlan = new GetStudentStudyPlanUseCase(
    users,
    studyPlans,
    schoolProgram,
    schedule,
    goals,
  );
  const mocked = env.UI_MOCK && env.NODE_ENV !== "production";
  const review = mocked
    ? buildReviewMock()
    : buildReviewReal({
        users,
        examEntries,
        examBudgets,
        catalogs,
        freeTime: getDayBudget,
        plans: studyPlans,
      });
  const mock = mocked
    ? buildExamData(users, {
        getStudentStudyPlan,
        listHomework,
        getNutritionOverview,
        getDayBudget,
      })
    : null;
  const mockOptions = {
    empty: process.env.UI_MOCK_EMPTY === "1",
    fail: process.env.UI_MOCK_FAIL === "1",
  };
  const adminUsersSource = mocked ? adminUsersMock(mockOptions) : adminUsers;
  const catalogAdminSource = mocked
    ? adminCatalogMock(mockOptions)
    : catalogAdmin;
  const ticketCategoryMock = new InMemoryTicketCategories({
    empty: process.env.UI_MOCK_EMPTY === "1",
    fail: process.env.UI_MOCK_FAIL === "1",
  });
  const mockReads = mocked
    ? {
        catalogOptions: new InMemoryCatalogOptions(mockOptions),
        listHomework: new InMemoryHomework(mockOptions),
        listSchoolProgram: new InMemorySchoolProgram(mockOptions),
        getStudentStudyPlan: new InMemoryStudyPlan(mockOptions),
        getNutritionOverview: new InMemoryNutrition(mockOptions),
        getDayBudget: new InMemoryDayBudget(mockOptions),
        getLeisureSuggestion: new InMemoryLeisure(mockOptions),
        getProfile: new InMemoryProfile(mockOptions),
        getStudyProfile: new InMemoryStudyProfile(mockOptions),
        counselorRoster: new InMemoryCounselorRoster(mockOptions),
        chapters: demoChapters(),
      }
    : null;
  const getStudentContext =
    mock?.context ??
    new GetStudentContextUseCase(
      users,
      examEntries,
      schoolGrades,
      goals,
      chapters,
      examBudgets,
      getStudentStudyPlan,
      listHomework,
      getNutritionOverview,
      getDayBudget,
    );
  const examData: NonNullable<Container["advising"]["examData"]> =
    mock?.examData ?? {
      getExamEditor: new GetExamEditorUseCase(examBudgets, catalogs),
      listExamFormOptions: new ListExamFormOptionsUseCase(examBudgets, catalogs),
      listExamOccurrences: new ListExamOccurrencesUseCase(examBudgets),
      createExamOccurrence: new CreateExamOccurrenceUseCase(examBudgets, catalogs),
      updateExamOccurrence: new UpdateExamOccurrenceUseCase(examBudgets, catalogs),
      saveExamBudget: new SaveExamBudgetUseCase(examBudgets, catalogs),
      saveExamWeights: new SaveExamWeightsUseCase(examBudgets, catalogs),
      getExamEntry: new GetExamEntryUseCase(
        users,
        examBudgets,
        examEntries,
        chapters,
        catalogs,
      ),
      listExamResults: new ListExamResultsUseCase(examEntries),
      saveExamEntry: new SaveExamEntryUseCase(users, examEntries, examBudgets, chapters),
      getSchoolGrades: new GetSchoolGradesUseCase(
        schoolGrades,
        catalogs,
        termRepository,
      ),
      saveSchoolGrade: new SaveSchoolGradeUseCase(schoolGrades, termRepository),
    };
  const terms = mock?.terms ?? new ManageTermsUseCase(termRepository);
  const resolvedProfile = mockReads?.getProfile ?? new GetProfileUseCase(users);
  const resolvedNutrition =
    mockReads?.getNutritionOverview ?? getNutritionOverview;
  const onboarding: OnboardingStatusReader = mocked
    ? new InMemoryOnboardingStatus({
        empty: process.env.UI_MOCK_EMPTY === "1",
        fail: process.env.UI_MOCK_FAIL === "1",
        onboarded: process.env.UI_MOCK_ONBOARDED === "1",
      })
    : new GetOnboardingStatusUseCase(resolvedProfile, schoolProgram);

  return {
    registerUser: new RegisterUserUseCase(users, sessions, crypto),
    loginUser: new LoginUserUseCase(users, sessions, crypto),
    logoutUser: new LogoutUserUseCase(sessions, crypto),
    resolveSession: new ResolveSessionUseCase(sessions, users, crypto),
    getProfile: resolvedProfile,
    onboarding,
    updateProfile: new UpdateProfileUseCase(
      users,
      sessions,
      crypto,
      schoolProgram,
    ),
    createGroup: new CreateGroupUseCase(groups),
    assignStudent: new AssignStudentToGroupUseCase(users, groups),
    counselorRoster:
      mockReads?.counselorRoster ?? new CounselorRosterUseCase(users, groups),
    listWeeklySchedule: new ListWeeklyScheduleUseCase(users, schedule),
    createScheduleEntry: new CreateScheduleEntryUseCase(users, schedule),
    updateScheduleEntry: new UpdateScheduleEntryUseCase(users, schedule),
    deleteScheduleEntry: new DeleteScheduleEntryUseCase(users, schedule),
    listHomework: mockReads?.listHomework ?? listHomework,
    createHomework: new CreateHomeworkUseCase(homework),
    setHomeworkCompletion: new SetHomeworkCompletionUseCase(homework),
    deleteHomework: new DeleteHomeworkUseCase(homework),
    getDayBudget: mockReads?.getDayBudget ?? getDayBudget,    setFreeTimeBudget: new SetFreeTimeBudgetUseCase(budget),
    planHomeworkTime: new PlanHomeworkTimeUseCase(homework, plans),
    deleteHomeworkPlan: new DeleteHomeworkPlanUseCase(plans),
    getNutritionOverview: resolvedNutrition,
    updatePhysicalProfile: new UpdatePhysicalProfileUseCase(users),
    saveMealPlan,
    toggleMealSlot: new ToggleMealSlotUseCase(saveMealPlan, mealPlans),
    catalogOptions:
      mockReads?.catalogOptions ?? new GetCatalogOptionsUseCase(catalogs),
    getLeisureSuggestion:
      mockReads?.getLeisureSuggestion ??
      new GetLeisureSuggestionUseCase(budget, plans, homework, catalogs),
    dashboardOverview: mocked
      ? new InMemoryDashboardOverview({
          empty: process.env.UI_MOCK_EMPTY === "1",
          fail: process.env.UI_MOCK_FAIL === "1",
        })
      : new GetDashboardOverviewUseCase(
          users,
          homework,
          schoolProgram,
          goals,
          studyPlans,
          budget,
          plans,
          mealPlans,
          catalogs,
        ),
    getWeeklyGoal: new GetWeeklyGoalUseCase(goals),
    toggleStudyBlock: new ToggleStudyBlockUseCase(goals),
    setStudyMinutes: new SetStudyMinutesUseCase(goals),
    setSubjectTests: new SetSubjectTestsUseCase(goals, studyPlans),
    getStudyProfile:
      mockReads?.getStudyProfile ??
      new GetStudyProfileUseCase(users, catalogs, studentExamResults, supplementaryCourses),
    updateStudyProfile: new UpdateStudyProfileUseCase(
      users,
      catalogs,
      schoolProgram,
    ),
    saveExamResult: new SaveExamResultUseCase(users, catalogs, studentExamResults),
    addSupplementaryCourse: new AddSupplementaryCourseUseCase(users, supplementaryCourses),
    deleteSupplementaryCourse: new DeleteSupplementaryCourseUseCase(users, supplementaryCourses),
    listSchoolProgram:
      mockReads?.listSchoolProgram ??
      new ListSchoolProgramUseCase(users, schoolProgram),
    addSchoolProgramEntry: new AddSchoolProgramEntryUseCase(users, schoolProgram),
    deleteSchoolProgramEntry: new DeleteSchoolProgramEntryUseCase(users, schoolProgram),
    getStudentStudyPlan: mockReads?.getStudentStudyPlan ?? getStudentStudyPlan,
    getStudentContext,
    counselorDashboard: mocked
      ? buildCounselorDashboardMock(review)
      : new GetCounselorDashboardUseCase(
          users,
          getStudentContext,
          review.reviewRequests.stats,
          review.batchGeneration,
        ),
    saveStudyPlanHeader: new SaveStudyPlanHeaderUseCase(users, studyPlans),
    addStudyPlanEntry: new AddStudyPlanEntryUseCase(users, studyPlans, chapters),
    deleteStudyPlanEntry: new DeleteStudyPlanEntryUseCase(users, studyPlans),
    listChapters: mockReads
      ? async () => mockReads.chapters
      : () => chapters.listAll(),
    reviewRequests: review.reviewRequests,
    tickets: mocked
      ? buildTicketMock(ticketCategoryMock, adminUsersSource)
      : {
          create: new CreateTicketUseCase(ticketRepository, ticketCategoryRepository),
          list: new ListTicketsUseCase(ticketRepository),
          get: new GetTicketUseCase(ticketRepository),
          reply: new ReplyTicketUseCase(ticketRepository),
          status: new UpdateTicketStatusUseCase(ticketRepository),
          assign: new AssignTicketUseCase(ticketRepository, adminUsers),
          stats: new TicketStatsUseCase(ticketRepository),
        },
    ticketCategories: {
      listActive: new ListActiveTicketCategoriesUseCase(
        mocked ? ticketCategoryMock : ticketCategoryRepository,
      ),
      manage: new ManageTicketCategoriesUseCase(
        mocked ? ticketCategoryMock : ticketCategoryRepository,
      ),
    },
    generateStudentPlan: review.generateStudentPlan,
    batchGeneration: review.batchGeneration,
    examData,
    admin: {
      dashboard: mocked
        ? buildAdminDashboardMock(review.reviewRequests.stats)
        : new GetAdminDashboardUseCase(
            new PrismaAdminMetricsRepository(),
            ragStats,
            review.reviewRequests.stats,
          ),
      terms,
      listUsers: new ListUsersUseCase(adminUsersSource),
      listCounselors: new ListCounselorsUseCase(adminUsersSource),
      changeUserRole: new ChangeUserRoleUseCase(adminUsers),
      support: new SupportUserUseCase(adminUsers, crypto),
      fields: new ManageLabelCatalogUseCase(catalogAdminSource, "fields"),
      grades: new ManageLabelCatalogUseCase(catalogAdminSource, "grades"),
      needs: new ManageLabelCatalogUseCase(catalogAdminSource, "needs"),
      exams: new ManageLabelCatalogUseCase(catalogAdminSource, "exams"),
      subjects: new ManageSubjectsUseCase(catalogAdminSource),
      books: new ManageBooksUseCase(catalogAdminSource),
      chapters: new ManageChaptersUseCase(catalogAdminSource),
    },
  };
}

/**
 * Exam-data use cases against in-memory fakes. Dev-only (`UI_MOCK=1`) and
 * deleted once Stage Backend wires the Prisma adapters.
 */
type StudentContextReads = {
  getStudentStudyPlan: GetStudentStudyPlanUseCase;
  listHomework: ListHomeworkUseCase;
  getNutritionOverview: GetNutritionOverviewUseCase;
  getDayBudget: GetDayBudgetUseCase;
};

function buildExamData(
  users: UserRepositoryPort,
  reads: StudentContextReads,
): {
  examData: NonNullable<Container["advising"]["examData"]>;
  terms: ManageTermsUseCase;
  context: GetStudentContextUseCase;
} {
  const store = new InMemoryExamData();
  const catalogs = new FakeCatalogRepository();
  catalogs.seed([], [], {
    subjects: MOCK_CATALOG_SUBJECTS,
    grades: MOCK_CATALOG_GRADES,
    fields: MOCK_CATALOG_FIELDS,
  });

  const chapters = new FakeChapterRepository();
  chapters.seed(
    store.chapters().map((chapter, index) => ({
      ...chapter,
      field: "علوم تجربی",
      number: index + 1,
      active: true,
    })),
  );

  return {
    terms: new ManageTermsUseCase(store),
    context: buildStudentContext(users, reads),
    examData: {
      getExamEditor: new GetExamEditorUseCase(store, catalogs),
      listExamFormOptions: new ListExamFormOptionsUseCase(store, catalogs),
      listExamOccurrences: new ListExamOccurrencesUseCase(store),
      createExamOccurrence: new CreateExamOccurrenceUseCase(store, catalogs),
      updateExamOccurrence: new UpdateExamOccurrenceUseCase(store, catalogs),
      saveExamBudget: new SaveExamBudgetUseCase(store, catalogs),
      saveExamWeights: new SaveExamWeightsUseCase(store, catalogs),
      getExamEntry: new GetExamEntryUseCase(users, store, store, chapters, catalogs),
      listExamResults: new ListExamResultsUseCase(store),
      saveExamEntry: new SaveExamEntryUseCase(users, store, store, chapters),
      getSchoolGrades: new GetSchoolGradesUseCase(store, catalogs, store),
      saveSchoolGrade: new SaveSchoolGradeUseCase(store, store),
    },
  };
}

/**
 * Student-context use case against the in-memory snapshot store. Dev-only
 * (`UI_MOCK=1`); `UI_MOCK_EMPTY=1` demos the honest empty states and
 * `UI_MOCK_FAIL=1` demos the per-block read-failed state. The four read use
 * cases stay real; only the exam/grade/weekly/budget source is faked.
 */
function buildStudentContext(
  users: UserRepositoryPort,
  reads: StudentContextReads,
): GetStudentContextUseCase {
  const snapshot = new InMemoryStudentSnapshot({
    demo: process.env.UI_MOCK_EMPTY !== "1",
    failExams: process.env.UI_MOCK_FAIL === "1",
    failExamBudgets: process.env.UI_MOCK_FAIL === "1",
  });
  const chapters = new FakeChapterRepository();
  chapters.seed(
    new InMemoryExamData().chapters().map((chapter, index) => ({
      ...chapter,
      field: "علوم تجربی",
      number: index + 1,
      active: true,
    })),
  );
  return new GetStudentContextUseCase(
    users,
    snapshot,
    snapshot,
    snapshot,
    chapters,
    snapshot,
    reads.getStudentStudyPlan,
    reads.listHomework,
    reads.getNutritionOverview,
    reads.getDayBudget,
  );
}

/**
 * Review requests + batch generation against in-memory stores. Dev-only
 * (`UI_MOCK=1`); the backend stage swaps the two adapters behind the same use
 * cases, so pages and actions do not change. Stats and the queue share one
 * store, so triage moves the dashboard counters too.
 */
type ReviewWiring = {
  generateStudentPlan: Pick<GenerateStudentPlanUseCase, "execute">;
  reviewRequests: NonNullable<Container["advising"]["reviewRequests"]>;
  batchGeneration: BatchGeneration;
};

type ReviewMock = ReviewWiring;

type ReviewRealInput = {
  users: PrismaUserRepository;
  examEntries: PrismaExamEntryRepository;
  examBudgets: PrismaExamBudgetRepository;
  catalogs: PrismaCatalogRepository;
  freeTime: GetDayBudgetUseCase;
  plans: PrismaStudyPlanRepository;
};

/**
 * Backend wiring: the same use cases the mock exercises, over the real Prisma
 * adapters and the OpenRouter plan model. No new env key — it reuses the RAG
 * OpenRouter settings.
 */
function buildReviewReal(input: ReviewRealInput): ReviewWiring {
  const requests = new PrismaReviewRequestRepository();
  const proposals = new PrismaProposalRepository();
  const generate = new GenerateStudentPlanUseCase(
    input.users,
    input.examEntries,
    input.examBudgets,
    input.catalogs,
    input.freeTime,
    input.plans,
    proposals,
    new OpenRouterPlanModel(),
  );
  return {
    generateStudentPlan: generate,
    reviewRequests: {
      create: new CreateReviewRequestUseCase(requests),
      list: new ListReviewRequestsUseCase(requests),
      transition: new TransitionReviewRequestUseCase(requests, input.users),
      stats: new ReviewRequestStatsUseCase(requests),
    },
    batchGeneration: new GeneratePlansBatchUseCase(
      input.users,
      generate,
      proposals,
    ),
  };
}

function buildReviewMock(): ReviewMock {
  const options = {
    empty: process.env.UI_MOCK_EMPTY === "1",
    fail: process.env.UI_MOCK_FAIL === "1",
  };
  const store = new InMemoryReviewRequests(options);
  return {
    generateStudentPlan: {
      execute: async (input) => {
        if (options.fail) throw new Error("mock: plan generation failed");
        return {
          status: "applied" as const,
          entries: [
            {
              dayOfWeek: 0,
              subject: "zist",
              minutes: 90,
              testsTarget: 30,
              note: "بودجه — فصل ۳، ص ۴۰–۵۵",
            },
            {
              dayOfWeek: 1,
              subject: "riazi",
              minutes: 60,
              testsTarget: 20,
              note: "پایه — مشتق، ص ۱۰۵–۱۱۲",
            },
          ],
          proposalId: `mock-${input.studentId}`,
          missingBlocks: [],
        };
      },
    },
    reviewRequests: {
      create: new CreateReviewRequestUseCase(store),
      list: new ListReviewRequestsUseCase(store),
      transition: new TransitionReviewRequestUseCase(store, store.lookup),
      stats: new ReviewRequestStatsUseCase(store),
    },
    batchGeneration: new InMemoryBatchGeneration(options),
  };
}

/**
 * Support tickets against the in-memory store; kept for the UI gate / dev mock
 * (`UI_MOCK=1`), the Prisma adapter is the production path. `UI_MOCK_EMPTY=1`
 * demos honest empties, `UI_MOCK_FAIL=1` a read error.
 */
function buildTicketMock(
  categories: InMemoryTicketCategories,
  users: AdminUsersRepositoryPort,
): NonNullable<Container["advising"]["tickets"]> {
  const store = new InMemorySupportTickets({
    empty: process.env.UI_MOCK_EMPTY === "1",
    fail: process.env.UI_MOCK_FAIL === "1",
    demo: process.env.UI_MOCK_EMPTY !== "1",
  });
  for (const row of categories.entries()) store.registerCategory(row.id, row.label);
  return {
    create: new CreateTicketUseCase(store, categories),
    list: new ListTicketsUseCase(store),
    get: new GetTicketUseCase(store),
    reply: new ReplyTicketUseCase(store),
    status: new UpdateTicketStatusUseCase(store),
    assign: new AssignTicketUseCase(store, users),
    stats: new TicketStatsUseCase(store),
  };
}

/**
 * Counselor dashboard against the in-memory roster/context store. Dev-only
 * (`UI_MOCK=1`); `UI_MOCK_EMPTY=1` demos the empty state and `UI_MOCK_FAIL=1`
 * demos the per-card read-failure state.
 */
function buildCounselorDashboardMock(
  review: ReviewMock | null,
): GetCounselorDashboardUseCase {
  const store = new InMemoryCounselorDashboard({
    empty: process.env.UI_MOCK_EMPTY === "1",
    fail: process.env.UI_MOCK_FAIL === "1",
  });
  return new GetCounselorDashboardUseCase(
    store,
    store,
    review?.reviewRequests.stats,
    review?.batchGeneration,
  );
}

/**
 * Admin dashboard against in-memory metrics. Dev-only (`UI_MOCK=1`);
 * `UI_MOCK_EMPTY=1` demos the honest empty states and `UI_MOCK_FAIL=1` demos a
 * single failed block (ingestion) with the other blocks still rendering.
 */
function buildAdminDashboardMock(
  reviewStats?: ReviewStatsReader,
): GetAdminDashboardUseCase {
  const options = {
    empty: process.env.UI_MOCK_EMPTY === "1",
    fail: process.env.UI_MOCK_FAIL === "1",
  };
  return new GetAdminDashboardUseCase(
    new InMemoryAdminMetrics(options),
    new InMemoryRagStats(options),
    reviewStats,
  );
}

/**
 * Lazy composition root.
 */
export function getContainer(): Container {
  if (
    !globalForContainer.__mrDanContainer ||
    globalForContainer.__mrDanContainerVersion !== CONTAINER_VERSION
  ) {
    globalForContainer.__mrDanContainer = build();
    globalForContainer.__mrDanContainerVersion = CONTAINER_VERSION;
  }
  return globalForContainer.__mrDanContainer;
}

export type { HealthProbe };
