export const FAKE_API_KEY = 'pk_test_fake_key';
export const FAKE_TEAM_ID = '9999999';
export const FAKE_TASK_ID = 'task_abc123';
export const FAKE_LIST_ID = 'list_xyz789';
export const FAKE_FOLDER_ID = 'folder_def456';
export const FAKE_SPACE_ID = 'space_ghi012';

export const taskFixture = {
  id: FAKE_TASK_ID,
  name: 'Test Task',
  status: { status: 'open', color: '#d3d3d3', type: 'open', orderindex: 0 },
  description: 'A test task',
  assignees: [],
  tags: [],
  priority: null,
  due_date: null,
  start_date: null,
  time_estimate: null,
  creator: { id: 1, username: 'test', email: 'test@test.com', profilePicture: null },
  list: { id: FAKE_LIST_ID, name: 'Test List', access: true },
  folder: { id: FAKE_FOLDER_ID, name: 'Test Folder', hidden: false, access: true },
  space: { id: FAKE_SPACE_ID },
  url: `https://app.clickup.com/t/${FAKE_TASK_ID}`,
};
