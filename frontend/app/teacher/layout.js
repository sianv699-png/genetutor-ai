// Заголовок вкладки и описание страницы (сама страница — клиентский компонент и не может их экспортировать)
export const metadata = {
  title: "Кабинет преподавателя",
  description: "Классы, коды приглашения и прогресс учеников.",
};

export default function Layout({ children }) {
  return children;
}
