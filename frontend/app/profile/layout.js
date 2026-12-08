// Заголовок вкладки и описание страницы (сама страница — клиентский компонент и не может их экспортировать)
export const metadata = {
  title: "Профиль",
  description: "Ваш прогресс, уровень, достижения и класс.",
};

export default function Layout({ children }) {
  return children;
}
