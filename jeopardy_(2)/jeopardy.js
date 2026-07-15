const API_URL = "https://rithm-jeopardy.herokuapp.com/api/";
const NUMBER_OF_CATEGORIES = 6;
const NUMBER_OF_CLUES_PER_CATEGORY = 5;

let categories = [];
let activeClue = null;
let activeClueMode = 0;
let isPlayButtonClickable = true;

$("#play").on("click", handleClickOfPlay);

/*
 * This uses event delegation because the clue elements
 * do not exist when the page first loads.
 */
$("#clues").on("click", ".clue", handleClickOfClue);

$("#active-clue").on("click", handleClickOfActiveClue);


/**
 * Starts or restarts the game.
 */
async function handleClickOfPlay() {
	if (!isPlayButtonClickable) {
		return;
	}

	isPlayButtonClickable = false;
	await setupTheGame();
}


/**
 * Resets the page, retrieves the categories and clues,
 * and fills the game board.
 */
async function setupTheGame() {
	$("#spinner").removeClass("disabled");

	$("#categories").empty();
	$("#clues").empty();
	$("#active-clue").empty();
	$("#play").text("Loading...");

	categories = [];
	activeClue = null;
	activeClueMode = 0;

	try {
		const categoryIds = await getCategoryIds();

		categories = await Promise.all(
			categoryIds.map(function(categoryId) {
				return getCategoryData(categoryId);
			})
		);

		fillTable(categories);
		$("#play").text("Game in Progress");
	} catch (error) {
		console.error(error);

		$("#active-clue").text(
			"Unable to load the game. Please try again."
		);

		$("#play").text("Try Again");
		isPlayButtonClickable = true;
	} finally {
		$("#spinner").addClass("disabled");
	}
}


/**
 * Retrieves category IDs and randomly selects six categories
 * that contain enough clues.
 */
async function getCategoryIds() {
	const response = await axios.get(
		`${API_URL}categories?count=100`
	);

	const availableCategories = response.data.filter(
		function(category) {
			return (
				category.clues_count >=
				NUMBER_OF_CLUES_PER_CATEGORY
			);
		}
	);

	const selectedCategories = _.shuffle(
		availableCategories
	).slice(0, NUMBER_OF_CATEGORIES);

	return selectedCategories.map(function(category) {
		return category.id;
	});
}


/**
 * Retrieves one category and selects five usable clues.
 */
async function getCategoryData(categoryId) {
	const response = await axios.get(
		`${API_URL}category?id=${categoryId}`
	);

	const categoryData = response.data;

	const validClues = categoryData.clues.filter(
		function(clue) {
			return clue.question && clue.answer;
		}
	);

	const selectedClues = _.shuffle(validClues)
		.slice(0, NUMBER_OF_CLUES_PER_CATEGORY)
		.map(function(clue, index) {
			return {
				id: clue.id,
				value:
					clue.value ||
					(index + 1) * 200,
				question: clue.question,
				answer: clue.answer
			};
		});

	return {
		id: categoryData.id,
		title: categoryData.title,
		clues: selectedClues
	};
}


/**
 * Creates the category headings and clue boxes.
 */
function fillTable(categoryData) {
	$("#categories").empty();
	$("#clues").empty();

	categoryData.forEach(function(category) {
		const categoryHeading = $("<th>")
			.text(category.title);

		$("#categories").append(categoryHeading);

		const clueColumn = $("<td>");

		category.clues.forEach(function(clue) {
			const clueElement = $("<div>")
				.addClass("clue")
				.attr("id", `${category.id}-${clue.id}`)
				.text(`$${clue.value}`);

			clueColumn.append(clueElement);
		});

		$("#clues").append(clueColumn);
	});
}


/**
 * Displays a selected question and removes it from
 * the remaining game data.
 */
function handleClickOfClue(event) {
	if (activeClueMode !== 0) {
		return;
	}

	const clickedClue = $(event.currentTarget);

	if (clickedClue.hasClass("viewed")) {
		return;
	}

	const ids = clickedClue
		.attr("id")
		.split("-");

	const categoryId = Number(ids[0]);
	const clueId = Number(ids[1]);

	const categoryIndex = categories.findIndex(
		function(category) {
			return category.id === categoryId;
		}
	);

	if (categoryIndex === -1) {
		return;
	}

	const clueIndex = categories[
		categoryIndex
	].clues.findIndex(function(clue) {
		return clue.id === clueId;
	});

	if (clueIndex === -1) {
		return;
	}

	activeClue =
		categories[categoryIndex].clues[clueIndex];

	categories[categoryIndex].clues.splice(
		clueIndex,
		1
	);

	if (
		categories[categoryIndex].clues.length === 0
	) {
		categories.splice(categoryIndex, 1);
	}

	clickedClue.addClass("viewed");
	activeClueMode = 1;

	$("#active-clue").text(activeClue.question);
}


/**
 * First click displays the answer.
 * Second click clears the answer.
 */
function handleClickOfActiveClue() {
	if (activeClueMode === 1) {
		activeClueMode = 2;
		$("#active-clue").text(activeClue.answer);
	} else if (activeClueMode === 2) {
		activeClueMode = 0;
		activeClue = null;
		$("#active-clue").empty();

		if (categories.length === 0) {
			isPlayButtonClickable = true;
			$("#play").text("Restart the Game!");
			$("#active-clue").text("The End!");
		}
	}
}