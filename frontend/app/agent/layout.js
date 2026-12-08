// Заголовок вкладки и описание страницы (сама страница — клиентский компонент и не может их экспортировать)
export const metadata = {
  title: "ИИ-репетитор",
  description: "Репетитор по генетике, который считает с помощью инструментов анализа.",
};

export default function Layout({ children }) {
  return children;
}
